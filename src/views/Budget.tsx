import type { AppState } from '../lib/types';
import { averageSpend, summarizeMonth } from '../lib/budget';
import { shiftMonth } from '../lib/dates';
import { Card, Money, MoneyInput, Progress, Stat } from './ui';

type Update = (fn: (s: AppState) => AppState) => void;

export function Budget({ state, update, month }: { state: AppState; update: Update; month: string }) {
  const sum = summarizeMonth(state, month);
  const avg = averageSpend(state, month, 3);
  const groups = [...new Set(sum.lines.map((l) => l.group))];

  const setAssigned = (categoryId: string, cents: number) =>
    update((s) => ({ ...s, budget: { ...s.budget, [month]: { ...(s.budget[month] ?? {}), [categoryId]: cents } } }));

  const copyLast = () =>
    update((s) => ({ ...s, budget: { ...s.budget, [month]: { ...(s.budget[shiftMonth(month, -1)] ?? {}) } } }));

  const fillFromAverage = () =>
    update((s) => {
      const plan = { ...(s.budget[month] ?? {}) };
      for (const [k, v] of avg) if (!plan[k]) plan[k] = Math.ceil(v / 500) * 500; // round up to $5
      return { ...s, budget: { ...s.budget, [month]: plan } };
    });

  return (
    <div className="stack">
      <div className="stats">
        <Stat label="Income this month" value={<Money c={sum.income} />} />
        <Stat label="Assigned" value={<Money c={sum.assigned} />} />
        <Stat label="Left to assign" value={<Money c={sum.leftToAssign} signed />} tone={sum.leftToAssign < 0 ? 'neg' : sum.leftToAssign === 0 ? 'pos' : undefined} />
      </div>
      <p className="hint">
        Zero-based budgeting: give every dollar of income a job until "Left to assign" is $0. Unspent money in a
        category rolls into next month, so irregular costs (car insurance, gifts) can build up over time.
      </p>
      <div className="toolbar">
        <button onClick={copyLast}>Copy last month's budget</button>
        <button onClick={fillFromAverage}>Fill empty lines from 3-month average</button>
      </div>
      {groups.map((g) => (
        <Card key={g} title={g}>
          <table className="budget-table">
            <thead>
              <tr><th>Category</th><th className="num">Assigned</th><th className="num">Spent</th><th className="num">Available</th><th /><th className="num muted">3-mo avg</th></tr>
            </thead>
            <tbody>
              {sum.lines.filter((l) => l.group === g).map((l) => (
                <tr key={l.categoryId}>
                  <td>{l.name}{l.carryover > 0 && <span className="tag">+{(l.carryover / 100).toFixed(0)} rolled over</span>}</td>
                  <td className="num"><MoneyInput label={`Assigned to ${l.name}`} value={l.assigned} onChange={(c) => setAssigned(l.categoryId, c)} /></td>
                  <td className="num"><Money c={l.spent} /></td>
                  <td className={`num ${l.available < 0 ? 'neg' : ''}`}><Money c={l.available} /></td>
                  <td className="bar-cell"><Progress value={l.spent} max={l.assigned + l.carryover} /></td>
                  <td className="num muted">{avg.get(l.categoryId) ? <Money c={avg.get(l.categoryId)!} /> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
    </div>
  );
}
