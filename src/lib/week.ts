import type { AppState, Cents, Goal } from './types';
import { monthOf, todayISO } from './dates';
import { TRANSFER_GROUP } from './defaults';

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const iso = (d: Date) => todayISO(d);

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const d = parse(day);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return iso(d);
}

export const addDays = (day: string, n: number) => {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return iso(d);
};

const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

export interface WeekSummary {
  start: string;
  end: string;
  /** Everyday spending allowed this week (from the month's plan, prorated by day). */
  allowance: Cents;
  spent: Cents;
  left: Cents;
  daysLeft: number; // including today
  hasPlan: boolean;
}

/**
 * "Left to spend this week" for everyday (flexible) categories.
 * Allowance = each day's share of the month's planned everyday spending, summed over Mon–Sun
 * (so a week that spans two months uses each month's plan for its own days).
 */
export function weekSummary(state: AppState, today = todayISO()): WeekSummary {
  const flex = new Set(state.categories.filter((c) => c.flexible && !c.isIncome && c.group !== TRANSFER_GROUP).map((c) => c.id));
  const start = weekStart(today);
  const end = addDays(start, 6);
  let allowance = 0;
  let hasPlan = false;
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    const mo = monthOf(day);
    const plan = state.budget[mo] ?? {};
    const monthly = Object.entries(plan).reduce((a, [cid, v]) => (flex.has(cid) ? a + v : a), 0);
    if (monthly > 0) hasPlan = true;
    allowance += monthly / daysInMonth(mo);
  }
  allowance = Math.round(allowance);
  let spent = 0;
  for (const t of state.transactions) {
    if (t.date < start || t.date > end || t.amount >= 0 || !t.categoryId || !flex.has(t.categoryId)) continue;
    spent -= t.amount;
  }
  return { start, end, allowance, spent, left: allowance - spent, daysLeft: Math.max(1, Math.round((parse(end).getTime() - parse(today).getTime()) / 86_400_000) + 1), hasPlan };
}

export type GoalStatus =
  | { kind: 'done' }
  | { kind: 'on-track'; perWeek: Cents }
  | { kind: 'behind'; by: Cents; perWeek: Cents }
  | { kind: 'no-date'; pct: number };

/**
 * On track = saved at least what steady saving from the start date would have reached by today.
 * perWeek = what's needed each week from now to finish on time.
 */
export function goalStatus(g: Goal, today = todayISO()): GoalStatus {
  if (g.saved >= g.target) return { kind: 'done' };
  if (!g.targetDate) return { kind: 'no-date', pct: g.target ? Math.round((g.saved / g.target) * 100) : 0 };
  const start = g.createdAt && g.createdAt < g.targetDate ? g.createdAt : today;
  const total = Math.max(1, (parse(g.targetDate).getTime() - parse(start).getTime()) / 86_400_000);
  const elapsed = Math.min(total, Math.max(0, (parse(today).getTime() - parse(start).getTime()) / 86_400_000));
  const daysLeft = Math.max(1, (parse(g.targetDate).getTime() - parse(today).getTime()) / 86_400_000);
  const perWeek = Math.ceil(((g.target - g.saved) / daysLeft) * 7);
  // Steady saving from the start date: where the balance should be by today.
  const expected = Math.round(g.target * (elapsed / total));
  if (g.saved >= expected) return { kind: 'on-track', perWeek };
  return { kind: 'behind', by: expected - g.saved, perWeek };
}

/** Next milestone (each 25% of the target) not yet reached. */
export function nextMilestone(g: Goal): Cents | null {
  for (const f of [0.25, 0.5, 0.75, 1]) {
    const m = Math.round(g.target * f);
    if (g.saved < m) return m;
  }
  return null;
}
