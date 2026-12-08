import type { Account, AppState, Cents, Owner, Transaction } from './types';
import { FUN_GROUP, TRANSFER_GROUP } from './defaults';
import { monthOf } from './dates';

export const ownerOf = (t: Transaction, accounts: Account[]): Owner => t.owner ?? accounts.find((a) => a.id === t.accountId)?.owner ?? 'ours';
export const payerOf = (t: Transaction, accounts: Account[]): Owner => accounts.find((a) => a.id === t.accountId)?.owner ?? 'ours';

export const ownerName = (o: Owner, s: AppState) => (o === 'ours' ? 'Ours' : s.settings.people[o]);

/** Partner A's share of shared costs (0–1). */
export function shareA(s: AppState): number {
  if (s.settings.split === 'income') {
    const { a, b } = s.settings.incomes;
    return a + b > 0 ? a / (a + b) : 0.5;
  }
  return 0.5;
}

/**
 * Who owes whom for money paid from one person's own account.
 * Positive = B owes A; negative = A owes B. Joint-account spending needs no settling.
 *  - A pays for something shared: B owes A B's share.
 *  - A pays for something of B's: B owes A all of it.
 * Settle-ups already recorded are subtracted.
 */
export function settleBalance(s: AppState): Cents {
  if (s.settings.split === 'off') return 0;
  const a = shareA(s);
  const skip = new Set(s.categories.filter((c) => c.group === TRANSFER_GROUP || c.isIncome).map((c) => c.id));
  let bal = 0;
  for (const t of s.transactions) {
    if (t.amount >= 0 || (t.categoryId && skip.has(t.categoryId))) continue;
    const payer = payerOf(t, s.accounts);
    if (payer === 'ours') continue;
    const spent = -t.amount;
    const owner = ownerOf(t, s.accounts);
    if (owner === payer) continue;
    const othersPart = owner === 'ours' ? Math.round(spent * (payer === 'a' ? 1 - a : a)) : spent;
    bal += payer === 'a' ? othersPart : -othersPart;
  }
  for (const st of s.settlements) bal += st.from === 'b' ? -st.amount : st.amount;
  return bal;
}

/** Fun money left this month for each partner. Totals only; purchases aren't listed anywhere. */
export function funMoneyLeft(s: AppState, month: string): { a: Cents; b: Cents; spentA: Cents; spentB: Cents } {
  const funA = s.categories.find((c) => c.group === FUN_GROUP && c.id === 'fun-a')?.id ?? 'fun-a';
  const funB = s.categories.find((c) => c.group === FUN_GROUP && c.id === 'fun-b')?.id ?? 'fun-b';
  let spentA = 0;
  let spentB = 0;
  for (const t of s.transactions) {
    if (monthOf(t.date) !== month || t.amount >= 0) continue;
    if (t.categoryId === funA) spentA -= t.amount;
    if (t.categoryId === funB) spentB -= t.amount;
  }
  const plan = s.budget[month] ?? {};
  const allowA = plan[funA] ?? s.settings.funMoney;
  const allowB = plan[funB] ?? s.settings.funMoney;
  return { a: allowA - spentA, b: allowB - spentB, spentA, spentB };
}

export const isFun = (categoryId: string | null, s: AppState) => !!categoryId && s.categories.find((c) => c.id === categoryId)?.group === FUN_GROUP;
