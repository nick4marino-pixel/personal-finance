import type { AppState } from './types';

/**
 * Every outside number the planners use: rates, program limits and tax rules.
 * Each has a source and an "as of" date, and you can change it in the app.
 * `verify` marks numbers from rules of thumb or secondary sources: check them before relying on them.
 */
export interface Figure {
  id: string;
  label: string;
  value: number;
  unit: '%' | '$' | '$/yr' | 'months' | 'score';
  asOf: string; // YYYY-MM-DD
  source: string;
  url: string;
  verify?: boolean;
  who?: 'lender' | 'tax' | 'program' | 'employer';
}

const PHL_RTT = 'https://www.phila.gov/services/payments-assistance-taxes/property-taxes/realty-transfer-tax';
const PHFA_KA = 'https://www.phfa.org/programs/assistance/keystone-advantage.aspx';
const PHFA_LIMITS = 'https://www.phfa.org/forms/sellersguide/appendices/a.pdf';

export const FIGURES: Figure[] = [
  // House
  { id: 'rate', label: '30-year mortgage rate (national average)', value: 7.21, unit: '%', asOf: '2026-12-03', source: 'Freddie Mac weekly survey', url: 'https://www.freddiemac.com/pmms', who: 'lender' },
  { id: 'phlTransfer', label: 'Philadelphia realty transfer tax, total (buyer usually pays half)', value: 4.578, unit: '%', asOf: '2026-12-08', source: 'City of Philadelphia', url: PHL_RTT },
  { id: 'subTransfer', label: 'Suburban transfer tax, total (1% state plus your town\'s rate)', value: 2, unit: '%', asOf: '2026-12-08', source: 'Typical; check your township', url: PHL_RTT, verify: true },
  { id: 'phlPropTax', label: 'Philadelphia real estate tax rate', value: 1.3998, unit: '%', asOf: '2026-07-20', source: 'City of Philadelphia', url: 'https://www.phila.gov/2026-07-20-learn-how-to-lower-your-property-tax-bill-ahead-of-the-2027-valuations/' },
  { id: 'phlHomestead', label: 'Philadelphia Homestead Exemption (off the assessed value)', value: 100_000, unit: '$', asOf: '2026-12-08', source: 'City of Philadelphia', url: 'https://www.phila.gov/Homestead' },
  { id: 'subPropTax', label: 'Suburban property tax, % of price (varies a lot by town)', value: 2, unit: '%', asOf: '2026-12-08', source: 'Rough guess; use the listing\'s tax bill', url: 'https://www.phila.gov/Homestead', verify: true },
  { id: 'fhaUpfront', label: 'FHA upfront mortgage insurance', value: 1.75, unit: '%', asOf: '2026-12-08', source: 'Wells Fargo explainer', url: 'https://www.wellsfargo.com/mortgage/learn/fha-mortgage-insurance-how-it-works/', who: 'lender' },
  { id: 'fhaAnnual', label: 'FHA yearly mortgage insurance', value: 0.55, unit: '%', asOf: '2026-12-08', source: 'Wells Fargo explainer', url: 'https://www.wellsfargo.com/mortgage/learn/fha-mortgage-insurance-how-it-works/', who: 'lender' },
  { id: 'pmi', label: 'Conventional PMI per year (ends at 78% of the price)', value: 0.5, unit: '%', asOf: '2026-12-08', source: 'Rule of thumb; ends by law at 78% (FDIC)', url: 'https://www.fdic.gov/consumer-compliance-examination-manual/v-5-homeowners-protection-act', verify: true, who: 'lender' },
  { id: 'closing', label: 'Other closing costs, % of price', value: 3, unit: '%', asOf: '2026-12-08', source: 'Rule of thumb; ask for a Loan Estimate', url: 'https://www.consumerfinance.gov/owning-a-home/', verify: true, who: 'lender' },
  { id: 'insurance', label: 'Homeowners insurance', value: 1_500, unit: '$/yr', asOf: '2026-12-08', source: 'Rule of thumb; get a quote', url: 'https://www.consumerfinance.gov/owning-a-home/', verify: true },
  { id: 'reserves', label: 'Savings to keep after moving in', value: 2, unit: 'months', asOf: '2026-12-08', source: 'Rule of thumb', url: 'https://www.consumerfinance.gov/owning-a-home/', verify: true },
  { id: 'dtiMax', label: 'Lender maximum: all debts as % of gross pay', value: 50, unit: '%', asOf: '2026-12-08', source: 'Fannie Mae Selling Guide B3-6-02', url: 'https://selling-guide.fanniemae.com/sel/b3-6-02/debt-income-ratios', who: 'lender' },
  { id: 'fhaStudent', label: 'FHA counts a $0 student loan payment as this % of the balance', value: 0.5, unit: '%', asOf: '2026-12-08', source: 'Rocket Mortgage summary of FHA rules', url: 'https://www.rocketmortgage.com/learn/fha-student-loan-guidelines', verify: true, who: 'lender' },
  // Help buying
  { id: 'kaPct', label: 'Keystone Advantage: % of price', value: 4, unit: '%', asOf: '2026-12-08', source: 'PHFA', url: PHFA_KA, who: 'program' },
  { id: 'kaMax', label: 'Keystone Advantage: most it gives', value: 6_000, unit: '$', asOf: '2026-12-08', source: 'PHFA', url: PHFA_KA, who: 'program' },
  { id: 'kfitPct', label: 'K-FIT: % of price', value: 5, unit: '%', asOf: '2026-12-08', source: 'Secondary summary of PHFA K-FIT', url: 'https://www.crowdfundedwealth.com/articles/first-time-home-buyer-programs-pennsylvania-2026-phfa', verify: true, who: 'program' },
  { id: 'assetCap', label: 'PHFA help: most savings you can have left after closing', value: 50_000, unit: '$', asOf: '2026-12-08', source: 'PHFA', url: PHFA_KA, who: 'program' },
  { id: 'creditMin', label: 'PHFA help: lowest credit score', value: 660, unit: 'score', asOf: '2026-12-08', source: 'PHFA', url: PHFA_KA, who: 'program' },
  { id: 'incPhl2', label: 'PHFA income limit, Philadelphia, 1–2 people', value: 147_200, unit: '$/yr', asOf: '2026-07-01', source: 'PHFA purchase price and income limits', url: PHFA_LIMITS, who: 'program' },
  { id: 'incPhl3', label: 'PHFA income limit, Philadelphia, 3 or more', value: 171_700, unit: '$/yr', asOf: '2026-07-01', source: 'PHFA purchase price and income limits', url: PHFA_LIMITS, who: 'program' },
  { id: 'incSub2', label: 'PHFA income limit, Bucks/Chester/Delaware/Montgomery, 1–2 people', value: 122_700, unit: '$/yr', asOf: '2026-07-01', source: 'PHFA purchase price and income limits', url: PHFA_LIMITS, who: 'program' },
  { id: 'incSub3', label: 'PHFA income limit, Bucks/Chester/Delaware/Montgomery, 3 or more', value: 141_100, unit: '$/yr', asOf: '2026-07-01', source: 'PHFA purchase price and income limits', url: PHFA_LIMITS, who: 'program' },
  { id: 'pfhMax', label: 'Philly First Home: most it gives', value: 10_000, unit: '$', asOf: '2026-12-08', source: 'City of Philadelphia', url: 'https://phila.gov/services/property-lots-housing/buy-sell-or-rent-a-property/buy-my-first-home/', who: 'program' },
  { id: 'pfhPct', label: 'Philly First Home: % of price', value: 6, unit: '%', asOf: '2026-12-08', source: 'City of Philadelphia', url: 'https://phila.gov/services/property-lots-housing/buy-sell-or-rent-a-property/buy-my-first-home/', who: 'program' },
  // Kids
  { id: 'birthCost', label: 'Out-of-pocket cost of giving birth with work insurance (2022 data)', value: 2_854, unit: '$', asOf: '2026-12-08', source: 'KFF', url: 'https://www.kff.org/health-costs/press-release/women-who-give-birth-incur-nearly-19000-in-additional-health-costs-including-2854-more-that-they-pay-out-of-pocket/', verify: true },
  { id: 'infantCare', label: 'Infant center care in PA (2024 average)', value: 14_910, unit: '$/yr', asOf: '2026-12-08', source: 'Child Care Aware of America', url: 'https://info.childcareaware.org/hubfs/Pricing%20and%20Landscape%20Infograms/Pricing%20Sheets%20PDF/2024-2025-price-fact-sheet-child-care-affordability-Penn.pdf' },
  { id: 'babyGear', label: 'Baby gear for the first year (crib, car seat, stroller)', value: 1_500, unit: '$', asOf: '2026-12-08', source: 'Rough guess; price your own list', url: 'https://www.consumerfinance.gov/', verify: true },
  { id: 'scholars', label: 'Keystone Scholars: free 529 money for each PA baby', value: 100, unit: '$', asOf: '2026-12-08', source: 'PA Treasury', url: 'https://patreasury.gov/newsroom/archive/2026/02-04-Taxes.html' },
  { id: 'trumpSeed', label: 'Trump account seed for babies born 2025–2028 (Form 4547)', value: 1_000, unit: '$', asOf: '2026-12-08', source: 'IRS', url: 'https://www.irs.gov/newsroom/4-million-children-have-been-signed-up-for-trump-accounts-with-1-million-claiming-the-1000-pilot-program-contribution', who: 'tax' },
  { id: 'pa529', label: 'PA 529 deduction per person per child', value: 19_000, unit: '$/yr', asOf: '2026-12-08', source: 'PA Treasury', url: 'https://patreasury.gov/newsroom/archive/2026/02-04-Taxes.html', who: 'tax' },
  { id: 'paTax', label: 'PA income tax rate', value: 3.07, unit: '%', asOf: '2026-12-08', source: 'PA Department of Revenue', url: 'https://www.pa.gov/agencies/revenue.html', verify: true, who: 'tax' },
  // Student loans
  { id: 'pov2', label: 'Federal poverty line, 2 people (48 states)', value: 21_640, unit: '$/yr', asOf: '2026-01-15', source: 'HHS poverty guidelines', url: 'https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm' },
  { id: 'povEach', label: 'Federal poverty line, each extra person', value: 5_680, unit: '$/yr', asOf: '2026-01-15', source: 'HHS poverty guidelines', url: 'https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm' },
  { id: 'ibrPct', label: 'IBR: % of income above 150% of the poverty line (15% if you first borrowed before July 2014)', value: 10, unit: '%', asOf: '2026-12-08', source: 'Federal Student Aid', url: 'https://studentaid.gov/manage-loans/repayment/plans/income-driven', verify: true, who: 'tax' },
];

const byId = new Map(FIGURES.map((f) => [f.id, f]));

/** A figure's value, using the household's own number if they changed it. */
export function fig(state: Pick<AppState, 'plans'>, id: string): number {
  const own = state.plans.figures?.[id];
  if (typeof own === 'number' && Number.isFinite(own)) return own;
  const f = byId.get(id);
  if (!f) throw new Error(`Unknown figure ${id}`);
  return f.value;
}

export const figure = (id: string): Figure => byId.get(id)!;

export const WHO_TEXT: Record<NonNullable<Figure['who']>, string> = {
  lender: 'Check with your lender.',
  tax: 'Check with a tax preparer.',
  program: 'Check with the program or your lender.',
  employer: 'Check with your district.',
};
