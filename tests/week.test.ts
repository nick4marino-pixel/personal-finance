import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { goalStatus, nextMilestone, weekStart, weekSummary } from '../src/lib/week';
import type { Goal } from '../src/lib/types';

describe('weekStart', () => {
  it('finds Monday', () => {
    expect(weekStart('2026-12-08')).toBe('2026-12-07'); // Tuesday
    expect(weekStart('2026-12-07')).toBe('2026-12-07'); // Monday
    expect(weekStart('2026-12-13')).toBe('2026-12-07'); // Sunday
    expect(weekStart('2027-01-01')).toBe('2026-12-28'); // crosses a year
  });
});

describe('weekSummary', () => {
  it('prorates everyday categories and subtracts this week\'s everyday spending', () => {
    const s = emptyState();
    s.budget['2026-12'] = { groceries: 310_00, dining: 0, rent: 1450_00 }; // rent is not everyday
    s.transactions = [
      { id: '1', date: '2026-12-08', accountId: 'a', payee: 'Grocer', amount: -40_00, categoryId: 'groceries' },
      { id: '2', date: '2026-12-08', accountId: 'a', payee: 'Rent', amount: -1450_00, categoryId: 'rent' },
      { id: '3', date: '2026-12-06', accountId: 'a', payee: 'Last week', amount: -99_00, categoryId: 'groceries' },
      { id: '4', date: '2026-12-09', accountId: 'a', payee: 'Refund', amount: 5_00, categoryId: 'groceries' },
    ];
    const w = weekSummary(s, '2026-12-08');
    expect(w.start).toBe('2026-12-07');
    expect(w.end).toBe('2026-12-13');
    expect(w.allowance).toBe(70_00); // $310 / 31 days × 7
    expect(w.spent).toBe(40_00);
    expect(w.left).toBe(30_00);
    expect(w.daysLeft).toBe(6);
    expect(w.hasPlan).toBe(true);
  });
  it('uses each month\'s plan for weeks that span two months', () => {
    const s = emptyState();
    s.budget['2026-12'] = { groceries: 310_00 }; // $10/day
    s.budget['2027-01'] = { groceries: 620_00 }; // $20/day
    const w = weekSummary(s, '2026-12-30'); // Mon Dec 28 – Sun Jan 3: 4 Dec days + 3 Jan days
    expect(w.allowance).toBe(4 * 10_00 + 3 * 20_00);
  });
  it('reports no plan', () => {
    expect(weekSummary(emptyState(), '2026-12-08').hasPlan).toBe(false);
  });
});

describe('goalStatus', () => {
  const g = (p: Partial<Goal>): Goal => ({ id: 'g', name: 'House', target: 36500_00, saved: 0, createdAt: '2026-01-01', targetDate: '2027-01-01', ...p });
  it('is on track when savings keep pace with the calendar', () => {
    const st = goalStatus(g({ saved: 20000_00 }), '2026-07-01'); // ~49.6% of the way, 54.8% saved
    expect(st.kind).toBe('on-track');
  });
  it('says how far behind', () => {
    const st = goalStatus(g({ saved: 10000_00 }), '2026-07-01');
    expect(st.kind).toBe('behind');
    if (st.kind === 'behind') expect(st.by).toBe(Math.round(36500_00 * (181 / 365)) - 10000_00);
  });
  it('gives the weekly amount needed', () => {
    const st = goalStatus(g({ saved: 0, createdAt: '2026-12-25' }), '2026-12-25'); // 7 days left
    expect(st.kind).toBe('on-track');
    if (st.kind === 'on-track') expect(st.perWeek).toBe(36500_00);
  });
  it('handles done and no-date goals', () => {
    expect(goalStatus(g({ saved: 36500_00 })).kind).toBe('done');
    expect(goalStatus(g({ targetDate: undefined, saved: 9125_00 }))).toEqual({ kind: 'no-date', pct: 25 });
  });
  it('finds the next 25% milestone', () => {
    expect(nextMilestone(g({ saved: 10000_00 }))).toBe(18250_00);
    expect(nextMilestone(g({ saved: 36500_00 }))).toBeNull();
  });
});
