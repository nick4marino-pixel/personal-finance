import type { AppState, Cents, HousePlan } from './types';
import { fig, figure } from './figures';

type S = Pick<AppState, 'plans'>;

export type Fit = 'likely' | 'check' | 'no';

export interface ProgramResult {
  id: string;
  name: string;
  /** Rough amount of help, or null when it isn't a set amount. */
  amount: Cents | null;
  fit: Fit;
  what: string;
  reasons: string[];
  url: string;
}

const dollars = (c: Cents) => `$${Math.round(c / 100).toLocaleString('en-US')}`;

/** Cash, checking and savings accounts: what PHFA counts as savings left after closing (retirement accounts aside). */
export function liquidSavings(state: Pick<AppState, 'accounts'>): Cents {
  return state.accounts.filter((a) => a.kind === 'checking' || a.kind === 'savings' || a.kind === 'cash').reduce((t, a) => t + a.balance, 0);
}

/** PHFA's income limit for this household and place. */
export function phfaIncomeLimit(plan: HousePlan, s: S): Cents {
  const big = plan.householdSize >= 3;
  const id = plan.place === 'philly' ? (big ? 'incPhl3' : 'incPhl2') : big ? 'incSub3' : 'incSub2';
  return fig(s, id) * 100;
}

/**
 * Which first-time buyer programs look worth asking about. This is a first pass, not a decision:
 * programs change, may not combine, and lenders make the call.
 */
export function checkPrograms(plan: HousePlan, savingsAfterClosing: Cents, s: S): ProgramResult[] {
  const out: ProgramResult[] = [];
  const limit = phfaIncomeLimit(plan, s);
  const cap = fig(s, 'assetCap') * 100;

  // Conditions shared by PHFA's programs
  let fit: Fit = 'likely';
  const reasons: string[] = [];
  const worse = (f: Fit) => {
    if (f === 'no' || (f === 'check' && fit === 'likely')) fit = f;
  };
  if (!plan.grossIncome) {
    worse('check');
    reasons.push('Add your pay to check the income limit.');
  } else if (plan.grossIncome > limit) {
    worse('no');
    reasons.push(`Your pay is over the income limit of ${dollars(limit)}.`);
  } else reasons.push(`Under the income limit of ${dollars(limit)}.`);
  if (plan.creditOk !== true) {
    worse(plan.creditOk === false ? 'no' : 'check');
    reasons.push(`Needs a credit score of ${fig(s, 'creditMin')} or higher.`);
  }
  if (savingsAfterClosing > cap) {
    worse('no');
    reasons.push(`You'd have about ${dollars(savingsAfterClosing)} left after closing. PHFA help allows at most ${dollars(cap)}.`);
  }
  if (!plan.firstTime) {
    worse('check');
    reasons.push('Usually for first-time buyers.');
  }

  out.push({
    id: 'ka',
    name: 'PHFA Keystone Advantage',
    amount: Math.min(Math.round((plan.price * fig(s, 'kaPct')) / 100), fig(s, 'kaMax') * 100),
    fit,
    what: `A 0% loan for down payment and closing costs: the lesser of ${fig(s, 'kaPct')}% or ${dollars(fig(s, 'kaMax') * 100)}, paid back over 10 years.`,
    reasons,
    url: figure('kaMax').url,
  });
  out.push({
    id: 'kfit',
    name: 'PHFA K-FIT',
    amount: Math.round((plan.price * fig(s, 'kfitPct')) / 100),
    fit: fit === 'likely' ? 'check' : fit,
    what: `About ${fig(s, 'kfitPct')}% of the price, forgiven over 10 years. Comes with PHFA's own first mortgage. Verify the details with PHFA.`,
    reasons,
    url: figure('kfitPct').url,
  });

  if (plan.place === 'philly') {
    const why: string[] = [];
    let pfh: Fit = 'likely';
    if (plan.propertyType === 'condo') {
      pfh = 'no';
      why.push('Single-family houses and duplexes only, not condos.');
    }
    if (!plan.firstTime) {
      if (pfh === 'likely') pfh = 'check';
      why.push('For first-time buyers.');
    }
    why.push('Take the housing counseling class before you sign an agreement of sale.');
    why.push('Only while the City has funding.');
    out.push({
      id: 'pfh',
      name: 'Philly First Home',
      amount: Math.min(fig(s, 'pfhMax') * 100, Math.round((plan.price * fig(s, 'pfhPct')) / 100)),
      fit: pfh,
      what: `A grant toward down payment and closing costs: the lesser of ${dollars(fig(s, 'pfhMax') * 100)} or ${fig(s, 'pfhPct')}% of the price.`,
      reasons: why,
      url: figure('pfhMax').url,
    });
    out.push({
      id: 'ttk',
      name: 'Turn the Key',
      amount: null,
      fit: 'check',
      what: 'New City-built homes sold below market (about $183,500 on average) to buyers under an income limit.',
      reasons: ['Few homes, and two salaries may be over the limit. Keep an eye on it.'],
      url: 'https://www.inquirer.com/real-estate/housing/turn-the-key-program-philadelphia-first-time-homebuyers-20261105.html',
    });
  }

  out.push({
    id: 'gnnd',
    name: 'Good Neighbor Next Door (teachers)',
    amount: null,
    fit: 'check',
    what: 'Teachers can buy HUD homes in revitalization areas at 50% off and must live there 3 years.',
    reasons: ['A lottery with few homes. Worth checking now and then, not planning around.'],
    url: 'https://hud.gov/helping-americans/good-neighbor',
  });
  out.push({
    id: 'homestead',
    name: 'PHFA HOMEstead',
    amount: null,
    fit: 'no',
    what: 'Down payment help for lower incomes.',
    reasons: ['Paused by PHFA since August 7, 2026.'],
    url: 'https://www.phfa.org/forms/sellersguide/memos_and_updates/current/2026-08-05_quarterly_program_update_3rd_quarter.pdf',
  });
  return out;
}
