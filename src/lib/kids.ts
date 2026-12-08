import type { AppState, Cents, KidsPlan, LeavePlan } from './types';
import { fig } from './figures';
import type { ReminderPreset } from './reminders';

type S = Pick<AppState, 'plans'>;

const noLeave = (): LeavePlan => ({ paidDays: 0, unpaidWeeks: 0, dailyPay: 0 });
export const defaultKidsPlan = (): KidsPlan => ({ careCost: 0, leave: { a: noLeave(), b: noLeave() }, sameEmployer: false });

/** Cash to have ready for the birth: hospital out-of-pocket plus first-year gear. */
export function birthCash(s: S): { hospital: Cents; gear: Cents; total: Cents } {
  const hospital = fig(s, 'birthCost') * 100;
  const gear = fig(s, 'babyGear') * 100;
  return { hospital, gear, total: hospital + gear };
}

/** Childcare per year: your own quote, or the PA infant center average. */
export const childcareYear = (plan: KidsPlan, s: S): Cents => plan.careCost || fig(s, 'infantCare') * 100;

export interface LeaveGap {
  /** Pay you won't get during unpaid weeks (5 work days a week). */
  lost: Cents;
  paidWeeks: number;
  unpaidWeeks: number;
}

/** Pennsylvania has no paid family leave, so time off is sick days (paid) plus unpaid weeks. */
export function leaveGap(l: LeavePlan): LeaveGap {
  return { lost: Math.round(l.unpaidWeeks * 5 * l.dailyPay), paidWeeks: l.paidDays / 5, unpaidWeeks: l.unpaidWeeks };
}

/** FMLA gives 12 weeks of job protection; spouses at the same employer may have to share 12 weeks. */
export function fmlaWarning(plan: KidsPlan): string | null {
  const weeks = (l: LeavePlan) => l.paidDays / 5 + l.unpaidWeeks;
  const a = weeks(plan.leave.a);
  const b = weeks(plan.leave.b);
  if (a > 12 || b > 12) return 'More than 12 weeks is past what FMLA protects. Check your contract.';
  if (plan.sameEmployer && a + b > 12) return 'You work for the same employer, and FMLA may limit you to 12 weeks combined. Check with your district.';
  return null;
}

/** A kids fund target: birth cash plus any unpaid leave. Childcare is a monthly cost, not a lump sum. */
export function kidsFundTarget(plan: KidsPlan, s: S): Cents {
  return birthCash(s).total + leaveGap(plan.leave.a).lost + leaveGap(plan.leave.b).lost;
}

export const KID_REMINDERS: (ReminderPreset & { afterBirthDays: number | null })[] = [
  {
    key: 'trump-4547',
    once: true,
    name: 'File Form 4547 for the $1,000 Trump account',
    note: 'For babies born 2025–2028 who are citizens with a Social Security number. File with your tax return or on the IRS site.',
    url: 'https://www.irs.gov/newsroom/4-million-children-have-been-signed-up-for-trump-accounts-with-1-million-claiming-the-1000-pilot-program-contribution',
    frequency: 'yearly',
    afterBirthDays: 60,
  },
  {
    key: 'idr-baby',
    once: true,
    name: 'Update loan payments for the new baby',
    note: 'A bigger family can lower an income-driven payment. Recertify after the birth instead of waiting for your yearly date.',
    url: 'https://studentaid.gov/idr/',
    frequency: 'yearly',
    afterBirthDays: 30,
  },
  {
    key: 'fsa',
    once: true,
    name: 'Sign up for a Dependent Care FSA',
    note: 'Pays for childcare with pre-tax money. Sign up at open enrollment or within 30 days of the birth.',
    url: 'https://www.irs.gov/publications/p503',
    frequency: 'yearly',
    afterBirthDays: 20,
  },
  {
    key: 'pa529',
    name: 'Add to the PA 529 by December 31',
    note: 'Each of you can deduct up to the PA limit per child from state tax. Keystone Scholars adds $100 for babies born in PA.',
    url: 'https://patreasury.gov/newsroom/archive/2026/02-04-Taxes.html',
    frequency: 'yearly',
    afterBirthDays: null, // every December 15
  },
];

/** When a kid reminder is first due: days after the due date, or the next December 15. */
export function kidReminderDue(r: (typeof KID_REMINDERS)[number], dueDate: string | undefined, today: string): string {
  if (r.afterBirthDays === null || !dueDate) {
    const y = Number(today.slice(0, 4));
    const dec = `${y}-12-15`;
    return dec >= today ? dec : `${y + 1}-12-15`;
  }
  const [y, m, d] = dueDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + r.afterBirthDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
