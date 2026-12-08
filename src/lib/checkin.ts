import type { AppState, Bill, Cents } from './types';
import { daysBetween, monthOf, occurrences, shiftMonth } from './dates';
import { addDays, weekStart, weekSummary } from './week';
import { FUN_GROUP, TRANSFER_GROUP } from './defaults';
import { summarizeMonth } from './budget';

/**
 * The week a check-in looks back on. On Saturday or Sunday that's this week (it's nearly over);
 * Monday to Friday it's last week.
 */
export function reviewWeek(today: string): { start: string; end: string } {
  const thisWeek = weekStart(today);
  const dow = daysBetween(thisWeek, today); // Mon=0 … Sun=6
  const start = dow >= 5 ? thisWeek : addDays(thisWeek, -7);
  return { start, end: addDays(start, 6) };
}

/** A check-in is due until one is finished on or after the Saturday of the week being reviewed. */
export function checkInDue(state: AppState, today: string): boolean {
  const last = state.meta.lastCheckIn;
  return !last || last < addDays(reviewWeek(today).start, 5);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "today", "yesterday", "Sunday" (within the last week), or "Dec 1". */
export function dayLabel(day: string | undefined, today: string): string {
  if (!day) return 'not yet';
  const ago = daysBetween(day, today);
  if (ago <= 0) return 'today';
  if (ago === 1) return 'yesterday';
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (ago < 7) return WEEKDAYS[date.getDay()];
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export interface SpendLine { name: string; amount: Cents }

/** Money out by category between two days. Fun money is one total; transfers are left out. */
export function spendingBetween(state: AppState, start: string, end: string): { lines: SpendLine[]; total: Cents; uncategorized: number } {
  const byCat = new Map<string, Cents>();
  const cats = new Map(state.categories.map((c) => [c.id, c]));
  let total = 0;
  let uncategorized = 0;
  for (const t of state.transactions) {
    if (t.date < start || t.date > end || t.amount >= 0) continue;
    const c = t.categoryId ? cats.get(t.categoryId) : undefined;
    if (c && (c.group === TRANSFER_GROUP || c.isIncome)) continue;
    if (!c) uncategorized++;
    const name = !c ? 'Needs a category' : c.group === FUN_GROUP ? 'Fun money' : c.name;
    byCat.set(name, (byCat.get(name) ?? 0) - t.amount);
    total -= t.amount;
  }
  const lines = [...byCat].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  return { lines, total, uncategorized };
}

/** Bills overdue plus everything due in the next `days` days, soonest first. */
export function billsDue(bills: Bill[], today: string, days = 14): { bill: Bill; date: string }[] {
  const horizon = addDays(today, days);
  const overdue = bills.filter((b) => b.nextDue < today).map((bill) => ({ bill, date: bill.nextDue }));
  const upcoming = bills.flatMap((bill) => occurrences(bill.nextDue, bill.frequency, today, horizon).map((date) => ({ bill, date })));
  return [...overdue, ...upcoming].sort((a, b) => a.date.localeCompare(b.date));
}

/** What's left from a week's everyday spending (negative = over). */
export const weekLeftover = (state: AppState, start: string): Cents => weekSummary(state, addDays(start, 6)).left;

/**
 * Send a week's leftover to a goal (adds to its saved amount) or roll it over (goalId null).
 * Each week can only be handled once, so two phones can't both move it.
 */
export function handleLeftover(state: AppState, start: string, goalId: string | null, amount: Cents): AppState {
  if (state.meta.leftovers?.[start]) return state;
  const move = goalId && amount > 0 ? amount : 0;
  return {
    ...state,
    goals: move ? state.goals.map((g) => (g.id === goalId ? { ...g, saved: g.saved + move } : g)) : state.goals,
    meta: { ...state.meta, leftovers: { ...(state.meta.leftovers ?? {}), [start]: { goalId: move ? goalId : null, amount: move } } },
  };
}

export const finishCheckIn = (state: AppState, today: string): AppState => ({ ...state, meta: { ...state.meta, lastCheckIn: today } });

export interface MonthReview {
  month: string;
  income: Cents;
  spending: Cents;
  /** Change in spending from the month before (positive = spent more). */
  change: Cents | null;
  top: SpendLine[];
  overPlan: SpendLine[]; // categories that went over their plan, by how much
  toGoals: Cents; // weekly leftovers moved to goals during the month
}

/** Last month at a glance, for the first check-in of a new month. */
export function monthReview(state: AppState, month: string): MonthReview {
  const sum = summarizeMonth(state, month);
  const prev = summarizeMonth(state, shiftMonth(month, -1));
  const start = `${month}-01`;
  const end = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const { lines } = spendingBetween(state, start, end);
  const overPlan = sum.lines
    .filter((l) => l.assigned > 0 && l.spent > l.assigned + l.carryover)
    .map((l) => ({ name: l.name, amount: l.spent - l.assigned - l.carryover }))
    .sort((a, b) => b.amount - a.amount);
  const toGoals = Object.entries(state.meta.leftovers ?? {})
    .filter(([wk]) => monthOf(addDays(wk, 6)) === month)
    .reduce((a, [, v]) => a + v.amount, 0);
  return { month, income: sum.income, spending: sum.spending, change: prev.spending > 0 ? sum.spending - prev.spending : null, top: lines.slice(0, 3), overPlan, toGoals };
}

/** Show last month's review on the first check-in of a month, during its first two weeks. */
export const showMonthReview = (state: AppState, today: string): boolean =>
  Number(today.slice(8, 10)) <= 14 && (!state.meta.lastCheckIn || monthOf(state.meta.lastCheckIn) < monthOf(today));
