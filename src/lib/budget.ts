import type { AppState, Cents } from './types';
import { monthOf, shiftMonth } from './dates';
import { TRANSFER_GROUP } from './defaults';

const transferIds = (state: AppState) => new Set(state.categories.filter((c) => c.group === TRANSFER_GROUP).map((c) => c.id));

export interface CategoryLine {
  categoryId: string;
  name: string;
  group: string;
  assigned: Cents;
  spent: Cents; // positive number = money spent
  carryover: Cents; // leftover rolled in from previous months (never negative)
  available: Cents; // carryover + assigned - spent
}

export interface MonthSummary {
  month: string;
  income: Cents;
  spending: Cents; // positive
  assigned: Cents;
  /**
   * Zero-based budgeting: every dollar of income gets a job. Unassigned income rolls forward, so this is
   * all income received through this month minus everything assigned through this month.
   */
  leftToAssign: Cents;
  lines: CategoryLine[];
  uncategorized: Cents; // positive spending with no category
}

function spentByCategory(state: AppState, month: string): Map<string | null, Cents> {
  const m = new Map<string | null, Cents>();
  const transfers = transferIds(state);
  for (const t of state.transactions) {
    if (monthOf(t.date) !== month || t.amount >= 0) continue;
    if (t.categoryId && transfers.has(t.categoryId)) continue;
    m.set(t.categoryId, (m.get(t.categoryId) ?? 0) - t.amount);
  }
  return m;
}

function earliestMonth(state: AppState): string | null {
  let min: string | null = null;
  for (const t of state.transactions) {
    const mo = monthOf(t.date);
    if (!min || mo < min) min = mo;
  }
  for (const mo of Object.keys(state.budget)) if (!min || mo < min) min = mo;
  return min;
}

/** Envelope carryover: unspent money in a category rolls forward; overspending resets to zero. */
function carryovers(state: AppState, month: string): Map<string, Cents> {
  const carry = new Map<string, Cents>();
  const start = earliestMonth(state);
  if (!start || start >= month) return carry;
  for (let mo = start; mo < month; mo = shiftMonth(mo, 1)) {
    const spent = spentByCategory(state, mo);
    const plan = state.budget[mo] ?? {};
    for (const c of state.categories) {
      if (c.isIncome || c.group === TRANSFER_GROUP) continue;
      if (c.group === 'Fun money') continue; // fun money starts fresh each month
      const avail = (carry.get(c.id) ?? 0) + (plan[c.id] ?? 0) - (spent.get(c.id) ?? 0);
      carry.set(c.id, Math.max(0, avail));
    }
  }
  return carry;
}

export function summarizeMonth(state: AppState, month: string): MonthSummary {
  const spent = spentByCategory(state, month);
  const carry = carryovers(state, month);
  const plan = state.budget[month] ?? {};
  const incomeIds = new Set(state.categories.filter((c) => c.isIncome).map((c) => c.id));

  const isIncome = (t: AppState['transactions'][number]) => t.amount > 0 && (t.categoryId === null || incomeIds.has(t.categoryId));
  let income = 0;
  let incomeToDate = 0;
  for (const t of state.transactions) {
    if (!isIncome(t)) continue;
    const mo = monthOf(t.date);
    if (mo === month) income += t.amount;
    if (mo <= month) incomeToDate += t.amount;
  }
  let assignedToDate = 0;
  for (const [mo, p] of Object.entries(state.budget)) {
    if (mo > month) continue;
    for (const [cid, v] of Object.entries(p)) if (!incomeIds.has(cid)) assignedToDate += v;
  }
  // Fun money counts as assigned even when not typed into the plan.
  const funCats = state.categories.filter((c) => c.group === 'Fun money');
  const months = new Set([...Object.keys(state.budget), ...state.transactions.map((t) => monthOf(t.date))]);
  for (const mo of months) if (mo <= month) for (const c of funCats) if ((state.budget[mo] ?? {})[c.id] === undefined) assignedToDate += state.settings.funMoney;

  const lines: CategoryLine[] = state.categories
    .filter((c) => !c.isIncome && c.group !== TRANSFER_GROUP)
    .map((c) => {
      // Fun money categories default to the household's equal fun money amount.
      const assigned = plan[c.id] ?? (c.group === 'Fun money' ? state.settings.funMoney : 0);
      const s = spent.get(c.id) ?? 0;
      const co = carry.get(c.id) ?? 0;
      return { categoryId: c.id, name: c.name, group: c.group, assigned, spent: s, carryover: co, available: co + assigned - s };
    });

  const assigned = lines.reduce((a, l) => a + l.assigned, 0);
  const spending = [...spent.values()].reduce((a, v) => a + v, 0);
  return {
    month,
    income,
    spending,
    assigned,
    leftToAssign: incomeToDate - assignedToDate,
    lines,
    uncategorized: spent.get(null) ?? 0,
  };
}

/** Average monthly spend per category over the last n full months before `month`. */
export function averageSpend(state: AppState, month: string, n = 3): Map<string, Cents> {
  const totals = new Map<string, Cents>();
  const months = new Set(state.transactions.map((t) => monthOf(t.date)));
  let counted = 0;
  for (let i = 1; i <= n; i++) {
    const mo = shiftMonth(month, -i);
    if (!months.has(mo)) continue; // don't drag the average down with months that have no data
    counted++;
    for (const [k, v] of spentByCategory(state, mo)) {
      if (k) totals.set(k, (totals.get(k) ?? 0) + v);
    }
  }
  for (const [k, v] of totals) totals.set(k, Math.round(v / counted));
  return totals;
}

export interface MonthPlanCheck {
  /** True when the month has no paychecks yet, so the plan uses both take-home amounts from Settings. */
  expected: boolean;
  /** Paychecks received this month, or both take-homes added together when none have arrived. */
  income: Cents;
  /** Income minus everything planned for this month (fun money included). Negative = planned more than comes in. */
  leftToPlan: Cents;
}

/**
 * One household pot: both take-home pays go in, and every bill, goal and fun money comes out.
 * For a future month with no paychecks yet, plan against the take-home pay typed in Settings.
 */
export function planCheck(state: AppState, month: string): MonthPlanCheck {
  const sum = summarizeMonth(state, month);
  const takeHome = state.settings.incomes.a + state.settings.incomes.b;
  const expected = sum.income === 0 && takeHome > 0;
  const income = expected ? takeHome : sum.income;
  return { expected, income, leftToPlan: income - sum.assigned };
}
