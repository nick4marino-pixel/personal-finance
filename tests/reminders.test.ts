import { describe, expect, it } from 'vitest';
import { LOAN_REMINDERS, hasReminder, reminderBill } from '../src/lib/reminders';
import { billsDue } from '../src/lib/checkin';

describe('loan reminders', () => {
  it('makes a yearly to-do with no amount, named for the person', () => {
    const b = reminderBill(LOAN_REMINDERS[0], 'Alex', '2027-03-01', 'x');
    expect(b).toMatchObject({ name: 'PSLF employment certification (Alex)', amount: 0, frequency: 'yearly', reminder: true });
    expect(hasReminder({ bills: [b] }, 'PSLF employment certification (Alex)')).toBe(true);
  });
  it('shows up in "coming up" like a bill', () => {
    const b = reminderBill(LOAN_REMINDERS[1], null, '2026-12-15', 'y');
    expect(billsDue([b], '2026-12-08').map((d) => d.date)).toEqual(['2026-12-15']);
  });
});
