import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { likelyAccount, payBills, quickPurchase, recentRepeats, topCategories } from '../src/lib/quick';
import type { AppState, Bill } from '../src/lib/types';

const base = (): AppState => {
  const s = emptyState();
  s.accounts = [
    { id: 'sav', name: 'Savings', kind: 'savings', balance: 0 },
    { id: 'chk', name: 'Checking', kind: 'checking', balance: 0 },
    { id: 'card', name: 'Card', kind: 'credit', balance: 0 },
  ];
  s.transactions = [
    { id: '1', date: '2026-12-01', accountId: 'chk', payee: 'Giant', amount: -50_00, categoryId: 'groceries', importHash: 'h1' },
    { id: '2', date: '2026-12-02', accountId: 'chk', payee: 'Giant', amount: -20_00, categoryId: 'groceries', importHash: 'h2' },
    { id: '3', date: '2026-12-03', accountId: 'card', payee: 'Wawa', amount: -6_50, categoryId: 'dining' },
    { id: '4', date: '2026-12-04', accountId: 'card', payee: 'Wawa ', amount: -7_25, categoryId: 'dining' },
    { id: '5', date: '2026-12-04', accountId: 'card', payee: 'Sunoco', amount: -40_00, categoryId: 'transport' },
    { id: '6', date: '2026-12-05', accountId: 'chk', payee: 'Payroll', amount: 2000_00, categoryId: 'income' },
    { id: '7', date: '2026-12-05', accountId: 'chk', payee: 'Card payment', amount: -300_00, categoryId: 'transfer', importHash: 'h3' },
  ];
  return s;
};

describe('topCategories', () => {
  it('puts the most used spending categories first and never offers income', () => {
    const top = topCategories(base(), 6).map((c) => c.id);
    expect(top.slice(0, 2).sort()).toEqual(['dining', 'groceries']);
    expect(top).not.toContain('income');
  });
  it('can leave out transfers for quick add', () => {
    expect(topCategories(base(), 50, { transfers: false }).map((c) => c.id)).not.toContain('transfer');
    expect(topCategories(base(), 50).map((c) => c.id)).toContain('transfer');
  });
  it('with no history, shows everyday spending (groceries, gas, eating out) before bills', () => {
    const s = emptyState();
    const top = topCategories(s, 3);
    expect(top.every((c) => c.flexible)).toBe(true);
    expect(top.map((c) => c.id)).toEqual(s.categories.filter((c) => c.flexible && !c.isIncome).slice(0, 3).map((c) => c.id));
  });
});

describe('everydayFirst', () => {
  it('puts everyday spending ahead of more-used bills for quick add', () => {
    const s = base();
    for (let i = 0; i < 5; i++) s.transactions.push({ id: `r${i}`, date: '2026-11-01', accountId: 'chk', payee: 'Rent', amount: -1_00, categoryId: 'rent', importHash: `r${i}` });
    expect(topCategories(s, 1)[0].id).toBe('rent');
    expect(topCategories(s, 1, { everydayFirst: true })[0].flexible).toBe(true);
  });
});

describe('likelyAccount', () => {
  it('uses the account of the last hand-added purchase', () => {
    expect(likelyAccount(base())).toBe('card');
  });
  it('otherwise picks a spending account over savings', () => {
    const s = base();
    s.transactions = [];
    expect(likelyAccount(s)).toBe('chk');
  });
  it('is null with no accounts', () => {
    expect(likelyAccount(emptyState())).toBeNull();
  });
});

describe('recentRepeats', () => {
  it('lists recent hand-added purchases, newest first, one per payee', () => {
    expect(recentRepeats(base(), 3)).toEqual([
      { payee: 'Sunoco', categoryId: 'transport', amount: 40_00 },
      { payee: 'Wawa', categoryId: 'dining', amount: 7_25 },
    ]);
  });
  it('never shows fun money purchases, which stay private', () => {
    const s = base();
    s.transactions.push({ id: '9', date: '2026-12-06', accountId: 'card', payee: 'Record store', amount: -30_00, categoryId: 'fun-a' });
    expect(recentRepeats(s, 3).map((r) => r.payee)).not.toContain('Record store');
  });
});

describe('quickPurchase', () => {
  it('saves a positive amount as money out and names it by category when no payee', () => {
    const s = base();
    const t = quickPurchase({ id: 'q', date: '2026-12-08', accountId: 'card', amount: 6_50, categoryId: 'groceries' }, s.categories);
    expect(t.amount).toBe(-6_50);
    expect(t.payee).toBe(s.categories.find((c) => c.id === 'groceries')!.name);
    expect(quickPurchase({ id: 'q', date: '2026-12-08', accountId: 'card', amount: 6_50, categoryId: 'groceries', payee: ' Wawa ' }, s.categories).payee).toBe('Wawa');
  });
});

describe('payBills', () => {
  const bills: Bill[] = [
    { id: 'rent', name: 'Rent', amount: 1500_00, frequency: 'monthly', nextDue: '2026-12-01', categoryId: null, autopay: false, isSubscription: false },
    { id: 'net', name: 'Internet', amount: 60_00, frequency: 'monthly', nextDue: '2026-12-05', categoryId: null, autopay: true, isSubscription: false },
    { id: 'form', name: 'PSLF form', amount: 0, frequency: 'yearly', nextDue: '2026-12-10', categoryId: null, autopay: false, isSubscription: false, reminder: true, once: true },
  ];
  it('moves picked repeating bills to their next date and removes picked one-time to-dos', () => {
    const out = payBills(bills, ['rent', 'form']);
    expect(out.map((b) => b.id)).toEqual(['rent', 'net']);
    expect(out[0].nextDue).toBe('2027-01-01');
    expect(out[1].nextDue).toBe('2026-12-05');
  });
});
