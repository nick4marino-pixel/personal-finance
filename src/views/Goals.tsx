import { useState } from 'react';
import type { AppState, Goal } from '../lib/types';
import { todayISO } from '../lib/dates';
import { parseMoney, uid } from '../lib/money';
import { Card, Empty, Money, MoneyInput, Progress } from './ui';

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
                  <span className="muted">
                    <Money c={left} /> to go{perWeek !== null && <> · save <Money c={perWeek} /> a week to reach it by {g.targetDate}</>}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <Empty>No goals yet. A good first one is an emergency fund of 3 months of essential spending.</Empty>
        )}
      </Card>
      <Card title="Add a goal">
        <div className="form-row">
          <input placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <input placeholder="Target amount" inputMode="decimal" value={d.target} onChange={(e) => setD({ ...d, target: e.target.value })} />
          <label>By (optional)<input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></label>
          <button className="primary" onClick={add}>Add goal</button>
        </div>
      </Card>
    </div>
  );
}
