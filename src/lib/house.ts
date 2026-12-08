import type { AppState, Cents, HousePlan } from './types';
import { fig } from './figures';

type S = Pick<AppState, 'plans'>;

export const defaultHousePlan = (): HousePlan => ({
  price: 300_000_00,
  downPct: 5,
  loan: 'conventional',
  place: 'philly',
  hoa: 0,
  grossIncome: 0,
  otherDebts: 0,
  studentBalance: 0,
  studentPayment: 0,
  householdSize: 2,
  creditOk: null,
  propertyType: 'house',
  firstTime: true,
});

/** Monthly principal and interest on a fixed-rate loan. */
export function monthlyPI(loan: Cents, ratePct: number, years = 30): Cents {
  const n = years * 12;
  const r = ratePct / 100 / 12;
  if (loan <= 0) return 0;
  if (r === 0) return Math.round(loan / n);
  return Math.round((loan * r) / (1 - (1 + r) ** -n));
}

/** First month (1-based) when the balance reaches `target`, or null if never within the term. */
export function monthWhenBalanceReaches(loan: Cents, ratePct: number, target: Cents, years = 30): number | null {
  const r = ratePct / 100 / 12;
  const pay = monthlyPI(loan, ratePct, years);
  let bal = loan;
  for (let m = 1; m <= years * 12; m++) {
    bal -= pay - bal * r;
    if (bal <= target) return m;
  }
  return null;
}

export interface HouseCosts {
  down: Cents;
  loanAmount: Cents; // including any financed FHA upfront premium
  upfrontMI: Cents;
  pi: Cents;
  tax: Cents;
  insurance: Cents;
  mi: Cents;
  hoa: Cents;
  monthly: Cents;
  /** When monthly mortgage insurance stops: months from now, 'life' of the loan, or null when there is none. */
  miEnds: number | 'life' | null;
  cash: { down: Cents; transferTax: Cents; closing: Cents; reserves: Cents; total: Cents };
  studentCounted: Cents;
  /** Housing as % of gross monthly pay, and all debts as %. Null without an income. */
  front: number | null;
  back: number | null;
}

export function houseCosts(plan: HousePlan, s: S): HouseCosts {
  const price = plan.price;
  const downPct = plan.loan === 'fha' ? Math.max(3.5, plan.downPct) : Math.max(3, plan.downPct);
  const down = Math.round((price * downPct) / 100);
  const base = price - down;
  const rate = fig(s, 'rate');
  const upfrontMI = plan.loan === 'fha' ? Math.round((base * fig(s, 'fhaUpfront')) / 100) : 0;
  const loanAmount = base + upfrontMI;
  const pi = monthlyPI(loanAmount, rate);

  const philly = plan.place === 'philly';
  const taxable = philly ? Math.max(0, price - fig(s, 'phlHomestead') * 100) : price;
  const tax = Math.round((taxable * fig(s, philly ? 'phlPropTax' : 'subPropTax')) / 100 / 12);
  const insurance = Math.round((fig(s, 'insurance') * 100) / 12);

  let mi = 0;
  let miEnds: HouseCosts['miEnds'] = null;
  if (plan.loan === 'fha') {
    mi = Math.round((base * fig(s, 'fhaAnnual')) / 100 / 12);
    // FHA: under 10% down, yearly insurance lasts the life of the loan; 10% or more, 11 years.
    miEnds = downPct < 10 ? 'life' : 132;
  } else if (downPct < 20) {
    mi = Math.round((base * fig(s, 'pmi')) / 100 / 12);
    miEnds = monthWhenBalanceReaches(base, rate, Math.round(price * 0.78));
  }

  const monthly = pi + tax + insurance + mi + plan.hoa;
  const transferTax = Math.round((price * fig(s, philly ? 'phlTransfer' : 'subTransfer')) / 100 / 2);
  const closing = Math.round((price * fig(s, 'closing')) / 100);
  const reserves = Math.round(monthly * fig(s, 'reserves'));

  // How lenders count student loans: FHA uses 0.5% of the balance when the payment is $0;
  // conventional loans can use a documented $0 income-driven payment.
  const studentCounted = plan.loan === 'fha' && plan.studentPayment === 0 ? Math.round((plan.studentBalance * fig(s, 'fhaStudent')) / 100) : plan.studentPayment;
  const gross = plan.grossIncome / 12;
  return {
    down,
    loanAmount,
    upfrontMI,
    pi,
    tax,
    insurance,
    mi,
    hoa: plan.hoa,
    monthly,
    miEnds,
    cash: { down, transferTax, closing, reserves, total: down + transferTax + closing + reserves },
    studentCounted,
    front: gross > 0 ? (monthly / gross) * 100 : null,
    back: gross > 0 ? ((monthly + plan.otherDebts + studentCounted) / gross) * 100 : null,
  };
}

export type Comfort = 'comfortable' | 'stretch' | 'over';

/** 28% for housing and 36% for all debts is comfortable; up to the lender maximum is a stretch. */
export function comfort(c: HouseCosts, s: S): Comfort | null {
  if (c.front === null || c.back === null) return null;
  if (c.front <= 28 && c.back <= 36) return 'comfortable';
  if (c.back <= fig(s, 'dtiMax')) return 'stretch';
  return 'over';
}

export const SCENARIOS: { label: string; downPct: number; loan: HousePlan['loan'] }[] = [
  { label: '3% down, conventional', downPct: 3, loan: 'conventional' },
  { label: '3.5% down, FHA', downPct: 3.5, loan: 'fha' },
  { label: '5% down, conventional', downPct: 5, loan: 'conventional' },
  { label: '10% down, conventional', downPct: 10, loan: 'conventional' },
  { label: '20% down, conventional', downPct: 20, loan: 'conventional' },
];

/** Weeks until `saved` reaches `target` saving `perWeek`. Null if it never will. */
export function weeksToGoal(target: Cents, saved: Cents, perWeek: Cents): number | null {
  if (saved >= target) return 0;
  if (perWeek <= 0) return null;
  return Math.ceil((target - saved) / perWeek);
}

/** The most you could pay for a house and stay "comfortable", by trying prices in $5,000 steps. */
export function comfortablePrice(plan: HousePlan, s: S): Cents | null {
  if (!plan.grossIncome) return null;
  let best: Cents | null = null;
  for (let price = 50_000_00; price <= 1_500_000_00; price += 5_000_00) {
    if (comfort(houseCosts({ ...plan, price }, s), s) === 'comfortable') best = price;
    else if (best !== null) break;
  }
  return best;
}
