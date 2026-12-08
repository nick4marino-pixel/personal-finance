import type { AppState, Cents, NudgePlan } from './types';
import { occurrences } from './dates';
import { addDays } from './week';

export const defaultNudges = (): NudgePlan => ({ payday: null, weekly: {}, raise: null });

const WEEKS_PER_PAY: Record<NonNullable<NudgePlan['payday']>['frequency'], number> = {
  weekly: 1,
  biweekly: 2,
  semimonthly: 52 / 24,
  monthly: 52 / 12,
};

/** A weekly amount turned into what to move each payday ("$25 a week" = $50 every two weeks). */
export const perPayday = (weekly: Cents, freq: NonNullable<NudgePlan['payday']>['frequency']): Cents => Math.round(weekly * WEEKS_PER_PAY[freq]);

/** Paydays between two days (inclusive), from any one known payday. Twice a month = that day and 15 days later. */
export function paydaysBetween(p: NonNullable<NudgePlan['payday']>, from: string, to: string): string[] {
  // Start well before `from` so occurrences can walk forward from the anchor.
  const anchor = p.next < from ? p.next : backUp(p.next, p.frequency, from);
  if (p.frequency === 'semimonthly') {
    const second = addDays(anchor, 15);
    return [...occurrences(anchor, 'monthly', from, to), ...occurrences(second, 'monthly', from, to)].sort();
  }
  return occurrences(anchor, p.frequency, from, to);
}

function backUp(day: string, freq: NonNullable<NudgePlan['payday']>['frequency'], before: string): string {
  let d = day;
  const step = freq === 'weekly' ? 7 : freq === 'biweekly' ? 14 : 0;
  for (let i = 0; i < 200 && d >= before; i++) {
    if (step) d = addDays(d, -step);
    else {
      const [y, m, dd] = d.split('-').map(Number);
      const t = new Date(y, m - 2, Math.min(dd, 28));
      d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    }
  }
  return d;
}

/** The payday to act on: one in the last 3 days (today included) that hasn't been handled yet. */
export function paydayDue(n: NudgePlan | undefined, today: string): string | null {
  if (!n?.payday) return null;
  const recent = paydaysBetween(n.payday, addDays(today, -3), today);
  const last = recent[recent.length - 1];
  if (!last || (n.lastPayday && n.lastPayday >= last)) return null;
  return last;
}

export interface Move { goalId: string; name: string; amount: Cents }

/** What to move to each goal this payday. */
export function paydayMoves(state: Pick<AppState, 'goals' | 'plans'>): Move[] {
  const n = state.plans.nudges;
  if (!n?.payday) return [];
  return state.goals
    .filter((g) => (n.weekly[g.id] ?? 0) > 0 && g.saved < g.target)
    .map((g) => ({ goalId: g.id, name: g.name, amount: perPayday(n.weekly[g.id], n.payday!.frequency) }));
}

/** "Done, we moved it": add each amount to its goal and remember this payday. Skip = record it with no moves. */
export function handlePayday(state: AppState, day: string, moved: boolean): AppState {
  const n = state.plans.nudges ?? defaultNudges();
  if (n.lastPayday && n.lastPayday >= day) return state;
  const moves = moved ? paydayMoves(state) : [];
  return {
    ...state,
    goals: state.goals.map((g) => {
      const m = moves.find((x) => x.goalId === g.id);
      return m ? { ...g, saved: g.saved + m.amount } : g;
    }),
    plans: { ...state.plans, nudges: { ...n, lastPayday: day } },
  };
}

/** "We got a raise": add the promised amount to the goal's weekly saving and clear the promise. */
export function applyRaise(state: AppState): AppState {
  const n = state.plans.nudges;
  if (!n?.raise) return state;
  const { goalId, extraWeekly } = n.raise;
  return { ...state, plans: { ...state.plans, nudges: { ...n, raise: null, weekly: { ...n.weekly, [goalId]: (n.weekly[goalId] ?? 0) + extraWeekly } } } };
}
