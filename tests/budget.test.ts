import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { planCheck, summarizeMonth } from '../src/lib/budget';
import type { AppState } from '../src/lib/types';

function state(): AppState {
  const s = emptyState();
  s.transactions = [
    { id: '1', date: '2026-11-01', accountId: 'a', payee: 'Payroll', amount: 3000_00, categoryId: 'income' },
    { id: '2', date: '2026-11-05', accountId: 'a', payee: 'Giant', amount: -150_00, categoryId: 'groceries' },
    { id: '3', date: '2026-11-07', accountId: 'a', payee: 'Dinner', amount: -120_00, categoryId: 'dining' },
    { id: '4', date: '2026-12-01', accountId: 'a', payee: 'Payroll', amount: 3000_00, categoryId: 'income' },
    { id: '5', date: '2026-12-03', accountId: 'a', payee: 'Giant', amount: -100_00, categoryId: 'groceries' },
    { id: '6', date: '2026-12-04', accountId: 'a', payee: 'Mystery', amount: -10_00, categoryId: null },
  ];
  s.budget = { '2026-11': { groceries: 200_00, dining: 100_00 }, '2026-12': { groceries: 200_00 } };
  return s;
}

describe('summarizeMonth', () => {
  it('computes income, spending and left to assign', () => {
    const m = summarizeMonth(state(), '2026-11');
    expect(m.income).toBe(3000_00);
    expect(m.spending).toBe(270_00);
    expect(m.assigned).toBe(300_00);
    expect(m.leftToAssign).toBe(2700_00);
    expect(m.lines.find((l) => l.categoryId === 'dining')!.available).toBe(-20_00);
  });
  it('rolls unassigned income into later months', () => {
    expect(summarizeMonth(state(), '2026-12').leftToAssign).toBe(6000_00 - 300_00 - 200_00);
  });
  it('rolls unspent money forward but not overspending', () => {
    const m = summarizeMonth(state(), '2026-12');
    const g = m.lines.find((l) => l.categoryId === 'groceries')!;
    expect(g.carryover).toBe(50_00);
    expect(g.available).toBe(150_00);
    expect(m.lines.find((l) => l.categoryId === 'dining')!.carryover).toBe(0);
    expect(m.uncategorized).toBe(10_00);
  });
});

describe('transfers', () => {
  it('are neither income nor spending', () => {
    const s = state();
    s.transactions.push(
      { id: 't1', date: '2026-12-10', accountId: 'cc', payee: 'PAYMENT THANK YOU', amount: 500_00, categoryId: 'transfer' },
      { id: 't2', date: '2026-12-10', accountId: 'a', payee: 'CARD PAYMENT', amount: -500_00, categoryId: 'transfer' },
    );
    const m = summarizeMonth(s, '2026-12');
    expect(m.income).toBe(3000_00);
    expect(m.spending).toBe(110_00);
    expect(m.lines.some((l) => l.categoryId === 'transfer')).toBe(false);
  });
});

describe('planCheck', () => {
  it('plans a future month against both take-home pays', () => {
    const s = state();
    s.settings.incomes = { a: 2650_00, b: 4800_00 };
    s.settings.funMoney = 200_00;
    s.budget['2027-02'] = { rent: 2200_00, groceries: 700_00 };
    const p = planCheck(s, '2027-02');
    expect(p.expected).toBe(true);
    expect(p.income).toBe(7450_00);
    // fun money for each of the two of you counts as planned
    expect(p.leftToPlan).toBe(7450_00 - 2200_00 - 700_00 - 2 * 200_00);
  });
  it('uses real paychecks once they arrive', () => {
    const s = state();
    s.settings.incomes = { a: 2650_00, b: 4800_00 };
    const p = planCheck(s, '2026-11');
    expect(p.expected).toBe(false);
    expect(p.income).toBe(3000_00);
    expect(p.leftToPlan).toBe(2700_00);
  });
});
