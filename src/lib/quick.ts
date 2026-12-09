import type { AppState, Bill, Category, Transaction } from './types';
import { advance } from './dates';
import { TRANSFER_GROUP } from './defaults';
import { isFun } from './household';

/** Categories you can pick for money out (no income): most used first, then everyday spending, then the rest in list order. */
export function spendingCategories(state: AppState, opts: { transfers?: boolean; everydayFirst?: boolean } = {}): Category[] {
  const transfers = opts.transfers ?? true;
  const every = (c: Category) => (opts.everydayFirst ? Number(!!c.flexible) : 0);
  const counts = new Map<string, number>();
  // Recent use counts most: look at the last 300 transactions by date.
  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300);
  for (const t of recent) if (t.categoryId && t.amount < 0) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  const order = new Map(state.categories.map((c, i) => [c.id, i]));
  return state.categories
    .filter((c) => !c.isIncome && (transfers || c.group !== TRANSFER_GROUP))
    .sort((a, b) => every(b) - every(a) || (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || Number(!!b.flexible) - Number(!!a.flexible) || (order.get(a.id)! - order.get(b.id)!));
}

/** The first few categories to show as one-tap buttons. */
export const topCategories = (state: AppState, n = 6, opts: { transfers?: boolean; everydayFirst?: boolean } = {}): Category[] => spendingCategories(state, opts).slice(0, n);

/** The account a quick add most likely belongs to: the one used for the last hand-added purchase, else the first spending account. */
export function likelyAccount(state: AppState): string | null {
  const manual = [...state.transactions].filter((t) => !t.importHash && t.amount < 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (manual && state.accounts.some((a) => a.id === manual.accountId)) return manual.accountId;
  const spend = state.accounts.find((a) => a.kind === 'checking' || a.kind === 'credit' || a.kind === 'cash');
  return (spend ?? state.accounts[0])?.id ?? null;
}

export interface Repeat { payee: string; categoryId: string; amount: number }

/** Up to n recent hand-added purchases with different payees, for "same as last time". Fun money stays private, so it never shows here. */
export function recentRepeats(state: AppState, n = 3): Repeat[] {
  const out: Repeat[] = [];
  const seen = new Set<string>();
  const manual = state.transactions.filter((t) => !t.importHash && t.amount < 0 && t.categoryId && !isFun(t.categoryId, state) && t.payee.trim());
  for (let i = manual.length - 1; i >= 0 && out.length < n; i--) {
    const t = manual[i];
    const key = t.payee.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ payee: t.payee.trim(), categoryId: t.categoryId!, amount: -t.amount });
  }
  return out;
}

/** A purchase from the quick add sheet. Amount is positive cents; it is saved as money out. */
export function quickPurchase(input: { id: string; date: string; accountId: string; amount: number; categoryId: string; payee?: string }, categories: Category[]): Transaction {
  const name = input.payee?.trim() || categories.find((c) => c.id === input.categoryId)?.name || 'Purchase';
  return { id: input.id, date: input.date, accountId: input.accountId, payee: name, amount: -Math.abs(input.amount), categoryId: input.categoryId };
}

/** Mark several bills paid at once: repeating bills move to their next date, one-time to-dos go away. */
export function payBills(bills: Bill[], ids: string[]): Bill[] {
  const pick = new Set(ids);
  return bills.filter((b) => !(pick.has(b.id) && b.once)).map((b) => (pick.has(b.id) ? { ...b, nextDue: advance(b.nextDue, b.frequency) } : b));
}
