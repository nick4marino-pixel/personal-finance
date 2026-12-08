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
      version: 2,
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
    categories: s.categories?.length ? s.categories : base.categories,
    version: 2,
  };
}
