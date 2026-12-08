import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { billsDue, checkInDue, dayLabel, finishCheckIn, handleLeftover, monthReview, reviewWeek, showMonthReview, spendingBetween, weekLeftover } from '../src/lib/checkin';
import type { AppState } from '../src/lib/types';

const base = (): AppState => {
  const s = emptyState();
  s.goals = [{ id: 'house', name: 'House', target: 40_000_00, saved: 1_000_00 }];
  s.budget['2026-12'] = { groceries: 310_00 }; // $70 a week
  s.transactions = [
    { id: '1', date: '2026-12-01', accountId: 'x', payee: 'Giant', amount: -50_00, categoryId: 'groceries' },
    { id: '2', date: '2026-12-02', accountId: 'x', payee: 'Movie', amount: -12_00, categoryId: 'fun-a' },
    { id: '3', date: '2026-12-03', accountId: 'x', payee: 'Card payment', amount: -300_00, categoryId: 'transfer' },
    { id: '4', date: '2026-12-04', accountId: 'x', payee: 'Mystery', amount: -8_00, categoryId: null },
    { id: '5', date: '2026-12-04', accountId: 'x', payee: 'Payroll', amount: 2000_00, categoryId: 'income' },
  ];
  return s;
};

describe('reviewWeek', () => {
  it('looks back at last week on a weekday and this week on the weekend', () => {
    expect(reviewWeek('2026-12-08')).toEqual({ start: '2026-11-30', end: '2026-12-06' }); // Tuesday
    expect(reviewWeek('2026-12-12')).toEqual({ start: '2026-12-07', end: '2026-12-13' }); // Saturday
    expect(reviewWeek('2026-12-13')).toEqual({ start: '2026-12-07', end: '2026-12-13' }); // Sunday
  });
});

describe('checkInDue', () => {
  it('is due until a check-in happens on or after that week\'s Saturday', () => {
    const s = base();
    expect(checkInDue(s, '2026-12-13')).toBe(true);
    s.meta.lastCheckIn = '2026-12-11'; // Friday: too early for this week
    expect(checkInDue(s, '2026-12-13')).toBe(true);
    s.meta.lastCheckIn = '2026-12-12';
    expect(checkInDue(s, '2026-12-13')).toBe(false);
    expect(checkInDue(s, '2026-12-15')).toBe(false); // Tuesday after: still covered
    expect(checkInDue(s, '2026-12-19')).toBe(true); // next Saturday
  });
});

describe('dayLabel', () => {
  it('says the day in plain words', () => {
    expect(dayLabel(undefined, '2026-12-08')).toBe('not yet');
    expect(dayLabel('2026-12-08', '2026-12-08')).toBe('today');
    expect(dayLabel('2026-12-07', '2026-12-08')).toBe('yesterday');
    expect(dayLabel('2026-12-06', '2026-12-08')).toBe('Sunday');
    expect(dayLabel('2026-11-20', '2026-12-08')).toBe('Nov 20');
  });
});

describe('spendingBetween', () => {
  it('groups by category, shows fun money as one total, skips transfers and income', () => {
    const r = spendingBetween(base(), '2026-11-30', '2026-12-06');
    expect(r.total).toBe(70_00);
    expect(r.uncategorized).toBe(1);
    expect(r.lines).toEqual([
      { name: 'Groceries', amount: 50_00 },
      { name: 'Fun money', amount: 12_00 },
      { name: 'Needs a category', amount: 8_00 },
    ]);
  });
});

describe('leftover', () => {
  it('moves a week\'s leftover to a goal only once', () => {
    let s = base();
    // Week Nov 30–Dec 6: Dec 1–6 have a plan (6 × $10), Nov 30 has none. $50 groceries spent.
    const left = weekLeftover(s, '2026-11-30');
    expect(left).toBe(10_00);
    s = handleLeftover(s, '2026-11-30', 'house', left);
    expect(s.goals[0].saved).toBe(1_010_00);
    expect(s.meta.leftovers?.['2026-11-30']).toEqual({ goalId: 'house', amount: 10_00 });
    s = handleLeftover(s, '2026-11-30', 'house', left);
    expect(s.goals[0].saved).toBe(1_010_00);
  });
  it('rolling over moves nothing', () => {
    const s = handleLeftover(base(), '2026-11-30', null, 10_00);
    expect(s.goals[0].saved).toBe(1_000_00);
    expect(s.meta.leftovers?.['2026-11-30']).toEqual({ goalId: null, amount: 0 });
  });
});

describe('monthReview', () => {
  it('sums the month and lists what went over plan', () => {
    let s = base();
    s.budget['2026-12'] = { groceries: 40_00 };
    s = handleLeftover(s, '2026-11-30', 'house', 5_00); // week ends Dec 6, counts for December
    const r = monthReview(s, '2026-12');
    expect(r.income).toBe(2000_00);
    expect(r.spending).toBe(70_00);
    expect(r.change).toBeNull();
    expect(r.top[0]).toEqual({ name: 'Groceries', amount: 50_00 });
    expect(r.overPlan).toEqual([{ name: 'Groceries', amount: 10_00 }]);
    expect(r.toGoals).toBe(5_00);
  });
  it('shows on the first check-in of a month', () => {
    const s = base();
    expect(showMonthReview(s, '2027-01-03')).toBe(true);
    expect(showMonthReview(finishCheckIn(s, '2027-01-03'), '2027-01-10')).toBe(false);
    expect(showMonthReview(finishCheckIn(s, '2026-12-27'), '2027-01-20')).toBe(false); // too late in the month
  });
});

describe('billsDue', () => {
  it('lists overdue first, then the next two weeks', () => {
    const bills = [
      { id: 'a', name: 'Rent', amount: 1450_00, frequency: 'monthly' as const, nextDue: '2026-12-01', categoryId: null, autopay: false, isSubscription: false },
      { id: 'b', name: 'Gym', amount: 10_00, frequency: 'weekly' as const, nextDue: '2026-12-10', categoryId: null, autopay: true, isSubscription: true },
    ];
    expect(billsDue(bills, '2026-12-08').map((d) => `${d.bill.id}${d.date}`)).toEqual(['a2026-12-01', 'b2026-12-10', 'b2026-12-17']);
  });
});
