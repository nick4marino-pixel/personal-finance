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
        <Stat label="Planned" value={<Money c={sum.assigned} />} />
        <Stat label="Left to assign" value={<Money c={sum.leftToAssign} signed />} tone={sum.leftToAssign < 0 ? 'neg' : sum.leftToAssign === 0 ? 'pos' : undefined} />
      </div>
      <p className="hint">
        Give every dollar of income a job until "Left to assign" is $0. Type each plan in the box on the right.
        Money you don't spend rolls into next month, so yearly costs like car insurance can build up.
      </p>
      <div className="toolbar">
        <button onClick={copyLast}>Copy last month's plan</button>
        <button onClick={fillFromAverage}>Fill blanks from usual spending</button>
      </div>
      {groups.map((g) => (
        <Card key={g} title={g}>
          <ul className="list">
            {sum.lines.filter((l) => l.group === g).map((l) => {
              const a = avg.get(l.categoryId);
              return (
                <li key={l.categoryId}>
                  <div className="main">
                    <span className="title">{l.name}</span>
                    <span className="meta">
                      Spent <Money c={l.spent} />
                      {l.carryover > 0 && <span className="tag">+<Money c={l.carryover} />&nbsp;rolled over</span>}
                      {a ? <span>· usual <Money c={a} /></span> : null}
                    </span>
                    <Progress value={l.spent} max={l.assigned + l.carryover} />
                  </div>
                  <div className="end">
                    <span className={l.available < 0 ? 'neg' : ''}>
                      {l.available < 0 ? <><Money c={-l.available} /> over</> : <><Money c={l.available} /> left</>}
                    </span>
                    <MoneyInput label={`Planned for ${l.name}`} value={l.assigned} onChange={(c) => setAssigned(l.categoryId, c)} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
