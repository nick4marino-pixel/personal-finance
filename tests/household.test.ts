import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { funMoneyLeft, settleBalance, shareA } from '../src/lib/household';
import { summarizeMonth } from '../src/lib/budget';
import type { AppState } from '../src/lib/types';

function household(split: AppState['settings']['split']): AppState {
  const s = emptyState();
  s.settings.split = split;
  s.settings.incomes = { a: 3000_00, b: 6000_00 };
  s.accounts = [
    { id: 'joint', name: 'Joint', kind: 'checking', balance: 0, owner: 'ours' },
    { id: 'ca', name: 'A card', kind: 'credit', balance: 0, owner: 'a' },
    { id: 'cb', name: 'B card', kind: 'credit', balance: 0, owner: 'b' },
  ];
  s.transactions = [
    { id: '1', date: '2026-12-01', accountId: 'ca', payee: 'Groceries', amount: -90_00, categoryId: 'groceries' }, // shared, A paid
    { id: '2', date: '2026-12-02', accountId: 'joint', payee: 'Rent', amount: -1500_00, categoryId: 'rent' }, // joint: nothing owed
    { id: '3', date: '2026-12-03', accountId: 'cb', payee: 'B lunch', amount: -15_00, categoryId: 'dining', owner: 'b' }, // B's own: nothing
    { id: '4', date: '2026-12-04', accountId: 'ca', payee: 'Gift for B mom', amount: -40_00, categoryId: 'gifts', owner: 'b' }, // B's, A paid
    { id: '5', date: '2026-12-05', accountId: 'ca', payee: 'Card payment', amount: -200_00, categoryId: 'transfer' }, // ignored
  ];
  // the transactions above say owner 'ours' unless set... account owner is default, so mark shared ones:
  s.transactions[0].owner = 'ours';
  return s;
}

describe('settle up', () => {
  it('is off unless a split is chosen', () => {
    expect(settleBalance(household('off'))).toBe(0);
  });
  it('50/50: B owes half of shared costs A paid, plus all of B\'s own costs A paid', () => {
    expect(settleBalance(household('equal'))).toBe(45_00 + 40_00);
  });
  it('by income: B earns two-thirds so owes two-thirds of shared costs', () => {
    const s = household('income');
    expect(shareA(s)).toBeCloseTo(1 / 3);
    expect(settleBalance(s)).toBe(60_00 + 40_00);
  });
  it('recorded settle-ups even it out', () => {
    const s = household('equal');
    s.settlements = [{ id: 'x', date: '2026-12-10', from: 'b', amount: 85_00 }];
    expect(settleBalance(s)).toBe(0);
  });
});

describe('fun money', () => {
  it('shows equal totals left, and counts toward the budget', () => {
    const s = emptyState();
    s.settings.funMoney = 100_00;
    s.transactions = [
      { id: '1', date: '2026-12-03', accountId: 'x', payee: 'Something', amount: -30_00, categoryId: 'fun-a' },
      { id: '2', date: '2026-11-03', accountId: 'x', payee: 'Last month', amount: -30_00, categoryId: 'fun-b' },
    ];
    expect(funMoneyLeft(s, '2026-12')).toEqual({ a: 70_00, b: 100_00, spentA: 30_00, spentB: 0 });
    const line = summarizeMonth(s, '2026-12').lines.find((l) => l.categoryId === 'fun-a')!;
    expect(line.assigned).toBe(100_00);
    expect(line.available).toBe(70_00);
  });
});
