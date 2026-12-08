import { describe, expect, it } from 'vitest';
import { birthCash, childcareYear, defaultKidsPlan, fmlaWarning, kidReminderDue, KID_REMINDERS, kidsFundTarget, leaveGap } from '../src/lib/kids';
import { reminderBill } from '../src/lib/reminders';

const s = { plans: {} };

describe('kids plan', () => {
  it('adds hospital costs and gear for birth cash', () => {
    expect(birthCash(s)).toEqual({ hospital: 2_854_00, gear: 1_500_00, total: 4_354_00 });
  });
  it('uses your childcare quote, or the PA average', () => {
    expect(childcareYear(defaultKidsPlan(), s)).toBe(14_910_00);
    expect(childcareYear({ ...defaultKidsPlan(), careCost: 18_000_00 }, s)).toBe(18_000_00);
  });
  it('counts unpaid weeks of leave as lost pay', () => {
    expect(leaveGap({ paidDays: 30, unpaidWeeks: 6, dailyPay: 300_00 })).toEqual({ lost: 9_000_00, paidWeeks: 6, unpaidWeeks: 6 });
    const plan = { ...defaultKidsPlan(), leave: { a: { paidDays: 30, unpaidWeeks: 6, dailyPay: 300_00 }, b: { paidDays: 10, unpaidWeeks: 0, dailyPay: 280_00 } } };
    expect(kidsFundTarget(plan, s)).toBe(4_354_00 + 9_000_00);
  });
  it('warns about FMLA limits', () => {
    const plan = { ...defaultKidsPlan(), leave: { a: { paidDays: 30, unpaidWeeks: 6, dailyPay: 0 }, b: { paidDays: 10, unpaidWeeks: 0, dailyPay: 0 } } };
    expect(fmlaWarning(plan)).toBeNull();
    expect(fmlaWarning({ ...plan, sameEmployer: true })).toMatch(/12 weeks combined/);
    expect(fmlaWarning({ ...plan, leave: { ...plan.leave, a: { paidDays: 30, unpaidWeeks: 8, dailyPay: 0 } } })).toMatch(/past what FMLA/);
  });
  it('dates reminders from the due date, and the 529 for mid-December', () => {
    const fsa = KID_REMINDERS.find((r) => r.key === 'fsa')!;
    expect(kidReminderDue(fsa, '2027-06-20', '2026-12-08')).toBe('2027-07-10');
    const p529 = KID_REMINDERS.find((r) => r.key === 'pa529')!;
    expect(kidReminderDue(p529, '2027-06-20', '2026-12-08')).toBe('2026-12-15');
    expect(kidReminderDue(p529, undefined, '2026-12-20')).toBe('2027-12-15');
    expect(reminderBill(fsa, null, '2027-07-10', 'x').once).toBe(true);
    expect(reminderBill(p529, null, '2026-12-15', 'y').once).toBeUndefined();
  });
});
