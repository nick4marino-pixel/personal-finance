import type { AppState, Cents } from './types';
import { perMonth, shiftMonth } from './dates';
import { averageSpend, summarizeMonth } from './budget';
import { formatCents } from './money';

export interface Insight {
  kind: 'warn' | 'tip' | 'good';
  text: string;
  /** Estimated yearly savings if acted on, when it can be estimated. */
  yearly?: Cents;
}

export const monthlyCost = (amount: Cents, freq: keyof typeof perMonth) => Math.round(amount * perMonth[freq]);

export function savingsInsights(state: AppState, month: string): Insight[] {
  const out: Insight[] = [];
  const sum = summarizeMonth(state, month);

  const subs = state.bills.filter((b) => b.isSubscription);
  const subsMonthly = subs.reduce((a, b) => a + monthlyCost(b.amount, b.frequency), 0);
  if (subs.length) {
    out.push({ kind: 'tip', text: `${subs.length} subscriptions cost ${formatCents(subsMonthly)}/month (${formatCents(subsMonthly * 12)}/year).` });
  }
  const toCancel = subs.filter((b) => b.audit === 'cancel' || b.audit === 'review');
  if (toCancel.length) {
    const yearly = toCancel.reduce((a, b) => a + monthlyCost(b.amount, b.frequency) * 12, 0);
    out.push({ kind: 'tip', text: `Cancelling ${toCancel.map((b) => b.name).join(', ')} would save about ${formatCents(yearly)} a year.`, yearly });
  }

  for (const l of sum.lines) {
    if (l.available < 0) out.push({ kind: 'warn', text: `${l.name} is overspent by ${formatCents(-l.available)} this month.` });
  }

  const prev = shiftMonth(month, -1);
  const avg = averageSpend(state, month, 3);
  const prevSum = summarizeMonth(state, prev);
  for (const l of prevSum.lines) {
    const a = avg.get(l.categoryId) ?? 0;
    if (a > 0 && l.group === 'Wants' && l.spent > a * 1.25 && l.spent - a > 20_00) {
      out.push({ kind: 'warn', text: `${l.name} last month was ${formatCents(l.spent)}, above your 3-month average of ${formatCents(a)}.` });
    }
  }

  if (sum.leftToAssign > 0) out.push({ kind: 'tip', text: `${formatCents(sum.leftToAssign)} of your income has no job yet. Assign it to a goal or debt.` });
  if (sum.leftToAssign < 0) out.push({ kind: 'warn', text: `You've budgeted ${formatCents(-sum.leftToAssign)} more than you've earned so far. Lower some categories or wait for your next paycheck.` });
  if (sum.uncategorized > 0) out.push({ kind: 'tip', text: `${formatCents(sum.uncategorized)} of spending is uncategorized. Categorize it so the budget is accurate.` });

  const card = state.debts.filter((d) => d.apr >= 15 && d.balance > 0);
  if (card.length) out.push({ kind: 'warn', text: `High-interest debt (${card.map((d) => d.name).join(', ')}) costs the most. Put extra payments there first.` });

  if (sum.income > 0) {
    const rate = (sum.income - sum.spending) / sum.income;
    if (rate >= 0.2) out.push({ kind: 'good', text: `You're keeping ${(rate * 100).toFixed(0)}% of this month's income. Nice.` });
  }
  return out;
}
