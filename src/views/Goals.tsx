import { useState } from 'react';
import type { AppState, Goal } from '../lib/types';
import { todayISO } from '../lib/dates';
import { parseMoney, uid } from '../lib/money';
import { Card, Empty, Fold, Money, MoneyInput, Progress } from './ui';
import { applyRaise, defaultNudges, perPayday } from '../lib/nudges';
import type { NudgePlan } from '../lib/types';

type Update = (fn: (s: AppState) => AppState) => void;

function monthsUntil(date: string): number {
  const [y, m] = date.split('-').map(Number);
  const now = new Date();
  return Math.max(1, (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth()));
}

export function Goals({ state, update }: { state: AppState; update: Update }) {
  const [d, setD] = useState({ name: '', target: '', date: '' });
  const add = () => {
    const target = parseMoney(d.target);
    if (!d.name || target === null) return;
    const g: Goal = { id: uid(), name: d.name, target, saved: 0, targetDate: d.date || undefined, createdAt: todayISO() };
    update((s) => ({ ...s, goals: [...s.goals, g], settings: { ...s.settings, leftoverGoalId: s.settings.leftoverGoalId ?? g.id } }));
    setD({ name: '', target: '', date: '' });
  };
  const nudges: NudgePlan = { ...defaultNudges(), ...state.plans.nudges };
  const setNudges = (p: Partial<NudgePlan>) => update((s) => ({ ...s, plans: { ...s.plans, nudges: { ...defaultNudges(), ...s.plans.nudges, ...p } } }));
  const [raise, setRaise] = useState({ goalId: '', extra: '' });
  const patch = (id: string, p: Partial<Goal>) => update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? { ...g, ...p } : g)) }));

  return (
    <div className="stack">
      {state.goals.length > 0 && (
        <Card title="Weekly leftover">
          <label className="form-row">
            <span className="muted small">Money left from each week's everyday spending goes to</span>
            <select value={state.settings.leftoverGoalId ?? ''} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, leftoverGoalId: e.target.value || null } }))}>
              {state.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
        </Card>
      )}
      <Card title="Savings goals">
        {state.goals.length ? (
          state.goals.map((g) => {
            const left = Math.max(0, g.target - g.saved);
            const perWeek = g.targetDate && g.targetDate > todayISO() ? Math.ceil((left / monthsUntil(g.targetDate)) * 12 / 52) : null;
            return (
              <div key={g.id} className="goal">
                <div className="row-between">
                  <strong>{g.name}</strong>
                  <button className="link" aria-label={`Delete ${g.name}`} onClick={() => update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))}>✕</button>
                </div>
                <Progress value={g.saved} max={g.target} />
                <div className="form-row">
                  <label>Saved<MoneyInput label={`${g.name} saved`} value={g.saved} onChange={(c) => patch(g.id, { saved: c })} /></label>
                  <label>Target<MoneyInput label={`${g.name} target`} value={g.target} onChange={(c) => patch(g.id, { target: c })} /></label>
                  <label>Save each week<MoneyInput label={`${g.name} each week`} value={nudges.weekly[g.id] ?? 0} onChange={(c) => setNudges({ weekly: { ...nudges.weekly, [g.id]: c } })} /></label>
                  <span className="muted">
                    <Money c={left} /> to go{perWeek !== null && <> · <Money c={perWeek} /> a week reaches it by {g.targetDate}</>}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <Empty>No goals yet. A good first one is an emergency fund of 3 months of essential spending.</Empty>
        )}
      </Card>
      {state.goals.length > 0 && (
        <Fold title="Payday reminder" note={nudges.payday ? 'On' : 'Off'}>
          <p className="hint">Small, regular amounts add up. On payday, Home reminds you to move each goal's weekly amount to savings, named by goal.</p>
          <div className="fields">
            <label>We get paid
              <select value={nudges.payday?.frequency ?? ''} onChange={(e) => setNudges({ payday: e.target.value ? { frequency: e.target.value as NonNullable<NudgePlan['payday']>['frequency'], next: nudges.payday?.next ?? todayISO() } : null })}>
                <option value="">No reminder</option>
                <option value="weekly">Every week</option>
                <option value="biweekly">Every two weeks</option>
                <option value="semimonthly">Twice a month</option>
                <option value="monthly">Once a month</option>
              </select>
            </label>
            {nudges.payday && (
              <label>A payday<input type="date" value={nudges.payday.next} onChange={(e) => e.target.value && setNudges({ payday: { ...nudges.payday!, next: e.target.value } })} /></label>
            )}
          </div>
          {nudges.payday && (
            <ul className="list">
              {state.goals.filter((g) => (nudges.weekly[g.id] ?? 0) > 0).map((g) => (
                <li key={g.id}><span className="main">{g.name}<span className="meta"><Money c={nudges.weekly[g.id]} /> a week</span></span><span><Money c={perPayday(nudges.weekly[g.id], nudges.payday!.frequency)} /> each payday</span></li>
              ))}
            </ul>
          )}
        </Fold>
      )}
      {state.goals.length > 0 && (
        <Fold title="Save more at our next raise" note={nudges.raise ? 'Promised' : undefined}>
          {nudges.raise ? (
            <>
              <p>At your next raise, <strong><Money c={nudges.raise.extraWeekly} /> more a week</strong> goes to <strong>{state.goals.find((g) => g.id === nudges.raise!.goalId)?.name ?? 'a goal'}</strong>.</p>
              <div className="form-row">
                <button onClick={() => update(applyRaise)}>We got a raise</button>
                <button className="link" onClick={() => setNudges({ raise: null })}>Remove</button>
              </div>
            </>
          ) : (
            <>
              <p className="hint">Promise now to save part of a future raise. You won't miss money you never got used to.</p>
              <div className="form-row">
                <select aria-label="Goal for the raise" value={raise.goalId} onChange={(e) => setRaise({ ...raise, goalId: e.target.value })}>
                  <option value="">Pick a goal</option>
                  {state.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <input placeholder="Extra per week" inputMode="decimal" value={raise.extra} onChange={(e) => setRaise({ ...raise, extra: e.target.value })} />
                <button onClick={() => { const c = parseMoney(raise.extra); if (raise.goalId && c) { setNudges({ raise: { goalId: raise.goalId, extraWeekly: Math.abs(c) } }); setRaise({ goalId: '', extra: '' }); } }}>Promise it</button>
              </div>
            </>
          )}
        </Fold>
      )}
      <Fold title="Add a goal" open={!state.goals.length}>
        <div className="form-row">
          <input placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <input placeholder="Target amount" inputMode="decimal" value={d.target} onChange={(e) => setD({ ...d, target: e.target.value })} />
          <label>By (optional)<input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></label>
          <button className="primary" onClick={add}>Add goal</button>
        </div>
      </Fold>
    </div>
  );
}
