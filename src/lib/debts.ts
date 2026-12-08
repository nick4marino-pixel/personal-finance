import type { Cents, Debt } from './types';

export interface PayoffResult {
  months: number;
  totalInterest: Cents;
  /** Month number (1-based) when each debt reaches zero. */
  payoffMonth: Record<string, number>;
  order: string[];
  /** True if payments never cover interest (plan would run forever). */
  stalled: boolean;
}

/**
 * Simulate paying off debts month by month.
 * Every debt gets its minimum; the extra amount (plus minimums freed by paid-off debts)
 * goes to the target debt: highest APR first (avalanche) or smallest balance first (snowball).
 */
export function simulatePayoff(
  debts: Debt[],
  extra: Cents,
  strategy: 'avalanche' | 'snowball',
  maxMonths = 600,
): PayoffResult {
  const live = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ ...d, bal: d.balance }));
  const order = [...live]
    .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr || a.bal - b.bal : a.bal - b.bal || b.apr - a.apr))
    .map((d) => d.id);
  const budget = live.reduce((a, d) => a + d.minPayment, 0) + extra;
  const payoffMonth: Record<string, number> = {};
  let totalInterest = 0;
  let month = 0;

  while (live.some((d) => d.bal > 0) && month < maxMonths) {
    month++;
    for (const d of live) {
      if (d.bal <= 0) continue;
      const interest = Math.round((d.bal * d.apr) / 100 / 12);
      d.bal += interest;
      totalInterest += interest;
    }
    let pool = budget;
    for (const d of live) {
      if (d.bal <= 0) continue;
      const pay = Math.min(d.minPayment, d.bal, pool);
      d.bal -= pay;
      pool -= pay;
    }
    for (const id of order) {
      if (pool <= 0) break;
      const d = live.find((x) => x.id === id)!;
      if (d.bal <= 0) continue;
      const pay = Math.min(pool, d.bal);
      d.bal -= pay;
      pool -= pay;
    }
    for (const d of live) if (d.bal <= 0 && !(d.id in payoffMonth)) payoffMonth[d.id] = month;
  }

  return { months: month, totalInterest, payoffMonth, order, stalled: live.some((d) => d.bal > 0) };
}
