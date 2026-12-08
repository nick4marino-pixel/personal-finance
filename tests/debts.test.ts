import { describe, expect, it } from 'vitest';
import { simulatePayoff } from '../src/lib/debts';
import type { Debt } from '../src/lib/types';

const debts: Debt[] = [
  { id: 'card', name: 'Card', balance: 2000_00, apr: 25, minPayment: 50_00 },
  { id: 'loan', name: 'Loan', balance: 500_00, apr: 6, minPayment: 25_00 },
];

describe('simulatePayoff', () => {
  it('avalanche targets the highest APR, snowball the smallest balance', () => {
    expect(simulatePayoff(debts, 100_00, 'avalanche').order).toEqual(['card', 'loan']);
    expect(simulatePayoff(debts, 100_00, 'snowball').order).toEqual(['loan', 'card']);
  });
  it('avalanche never costs more interest than snowball', () => {
    const a = simulatePayoff(debts, 100_00, 'avalanche');
    const s = simulatePayoff(debts, 100_00, 'snowball');
    expect(a.totalInterest).toBeLessThanOrEqual(s.totalInterest);
    expect(a.stalled).toBe(false);
  });
  it('extra payments shorten payoff', () => {
    expect(simulatePayoff(debts, 200_00, 'avalanche').months).toBeLessThan(simulatePayoff(debts, 0, 'avalanche').months);
  });
  it('detects payments that never cover interest', () => {
    const r = simulatePayoff([{ id: 'x', name: 'x', balance: 10000_00, apr: 30, minPayment: 10_00 }], 0, 'avalanche', 120);
    expect(r.stalled).toBe(true);
  });
  it('pays a single small debt in one month', () => {
    const r = simulatePayoff([{ id: 'x', name: 'x', balance: 50_00, apr: 0, minPayment: 100_00 }], 0, 'avalanche');
    expect(r.months).toBe(1);
    expect(r.totalInterest).toBe(0);
  });
});
