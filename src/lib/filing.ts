import type { AppState, Cents, FilingPlan } from './types';
import { fig } from './figures';

type S = Pick<AppState, 'plans'>;

export const RAP_SOURCE = 'https://edfinancial.studentaid.gov/RAP';

export const defaultFilingPlan = (): FilingPlan => ({
  agi: { a: 0, b: 0 },
  loans: { a: 0, b: 0 },
  standard: { a: 0, b: 0 },
  dependents: 0,
  plan: 'rap',
  extraTax: 0,
});

/**
 * RAP monthly payment: a percent of all AGI by bracket ($10k steps: 1% to 10%),
 * $120 a year at $10,000 or less, minus $50 a month per dependent, never under $10.
 */
export function rapMonthly(agi: Cents, dependents: number): Cents {
  const dollars = agi / 100;
  let yearly: number;
  if (dollars <= 10_000) yearly = 120_00;
  else {
    const pct = Math.min(10, Math.ceil((dollars - 10_000) / 10_000));
    yearly = Math.round((agi * pct) / 100);
  }
  return Math.max(10_00, Math.round(yearly / 12) - dependents * 50_00);
}

/** Poverty line for a family size, from the 2-person line and the step per person. */
export const povertyLine = (size: number, s: S): Cents => Math.round((fig(s, 'pov2') + (size - 2) * fig(s, 'povEach')) * 100);

/** IBR monthly payment: a percent of income above 150% of the poverty line, never more than the standard payment. */
export function ibrMonthly(agi: Cents, familySize: number, standard: Cents, s: S): Cents {
  const above = Math.max(0, agi - 1.5 * povertyLine(familySize, s));
  const pay = Math.round((above * fig(s, 'ibrPct')) / 100 / 12);
  return standard > 0 ? Math.min(pay, standard) : pay;
}

export interface Payments { a: Cents; b: Cents; total: Cents }

/** Split one household payment between two borrowers by their share of the loans. */
function split(total: Cents, loans: { a: Cents; b: Cents }): Payments {
  const all = loans.a + loans.b;
  if (!all) return { a: 0, b: 0, total: 0 };
  const a = Math.round((total * loans.a) / all);
  return { a, b: total - a, total };
}

export function jointPayments(p: FilingPlan, s: S): Payments {
  const agi = p.agi.a + p.agi.b;
  const family = 2 + p.dependents;
  if (p.plan === 'rap') return split(rapMonthly(agi, p.dependents), p.loans);
  const both = split(ibrMonthly(agi, family, 0, s), p.loans);
  const a = p.loans.a ? (p.standard.a ? Math.min(both.a, p.standard.a) : both.a) : 0;
  const b = p.loans.b ? (p.standard.b ? Math.min(both.b, p.standard.b) : both.b) : 0;
  return { a, b, total: a + b };
}

/** Filing separately: each payment uses only that person's income. Kids go on whichever return lowers the total. */
export function separatePayments(p: FilingPlan, s: S): Payments {
  const family = 2 + p.dependents;
  const one = (who: 'a' | 'b', deps: number): Cents => {
    if (!p.loans[who]) return 0;
    return p.plan === 'rap' ? rapMonthly(p.agi[who], deps) : ibrMonthly(p.agi[who], family, p.standard[who], s);
  };
  const opts = [
    { a: one('a', p.dependents), b: one('b', 0) },
    { a: one('a', 0), b: one('b', p.dependents) },
  ].map((o) => ({ ...o, total: o.a + o.b }));
  return opts[0].total <= opts[1].total ? opts[0] : opts[1];
}

export interface FilingComparison {
  joint: Payments;
  separate: Payments;
  /** Loan payments saved per year by filing separately. */
  loanSavings: Cents;
  /** Loan savings minus the extra tax from filing separately. Positive = separate looks better. */
  net: Cents;
}

export function compareFiling(p: FilingPlan, s: S): FilingComparison {
  const joint = jointPayments(p, s);
  const separate = separatePayments(p, s);
  const loanSavings = (joint.total - separate.total) * 12;
  return { joint, separate, loanSavings, net: loanSavings - p.extraTax };
}
