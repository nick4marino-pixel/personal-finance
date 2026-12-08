import type { AppState } from './types';
import { emptyState, FLEXIBLE_IDS } from './defaults';
import { todayISO } from './dates';

/**
 * Bring any saved shape up to the current version. Never throws on old data:
 * unknown or missing fields fall back to defaults so saved work keeps opening.
 */
export function migrate(raw: unknown, today = todayISO()): AppState {
  if (!raw || typeof raw !== 'object') return emptyState();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s = raw as any;
  const base = emptyState();

  if (!s.version || s.version === 1) {
    // v1 (localStorage, Dec 2026): no theme, leftover goal, flexible flags, goal dates or meta.
    s = {
      ...base,
      ...s,
      version: 2 as number,
      categories: (Array.isArray(s.categories) ? s.categories : base.categories).map((c: { id: string; flexible?: boolean }) => ({
        ...c,
        flexible: c.flexible ?? FLEXIBLE_IDS.includes(c.id),
      })),
      goals: (Array.isArray(s.goals) ? s.goals : []).map((g: { createdAt?: string }) => ({ ...g, createdAt: g.createdAt ?? today })),
      settings: { ...base.settings, ...(s.settings ?? {}) },
      meta: {},
    };
    if (!s.settings.leftoverGoalId && s.goals[0]) s.settings.leftoverGoalId = s.goals[0].id;
  }

  if (s.version === 2) {
    // v2 → v3: who's who, split settings, fun money categories, settle-ups.
    const cats = Array.isArray(s.categories) ? s.categories : base.categories;
    const add = base.categories.filter((c) => c.group === 'Fun money' && !cats.some((x: { id: string }) => x.id === c.id));
    s = { ...s, version: 3, categories: [...cats, ...add], settlements: s.settlements ?? [], settings: { ...base.settings, ...(s.settings ?? {}) } };
  }

  if (s.version === 3) {
    // v3 → v4: planner inputs (house, kids, filing, savings nudges). Nothing else changes.
    s = { ...s, version: 4, plans: s.plans ?? {} };
  }

  // Fill anything still missing, without overwriting what was saved.
  return {
    ...base,
    ...s,
    settings: { ...base.settings, ...s.settings },
    meta: { ...base.meta, ...s.meta },
    accounts: s.accounts ?? [],
    transactions: s.transactions ?? [],
    bills: s.bills ?? [],
    debts: s.debts ?? [],
    goals: s.goals ?? [],
    rules: s.rules ?? base.rules,
    budget: s.budget ?? {},
    settlements: s.settlements ?? [],
    plans: s.plans && typeof s.plans === 'object' ? s.plans : {},
    categories: s.categories?.length ? s.categories : base.categories,
    version: 4,
  };
}
