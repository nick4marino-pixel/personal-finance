import type { AppState } from '../lib/types';
import { summarizeMonth } from '../lib/budget';
import { savingsInsights } from '../lib/insights';
import { daysBetween, monthOf, occurrences, todayISO, monthLabel } from '../lib/dates';
import { Card, Empty, Money, Progress, Stat } from './ui';

export function Dashboard({ state }: { state: AppState; go: (t: 'Home' | 'Budget' | 'Spending' | 'Bills' | 'Goals') => void }) {
  const month = monthOf(todayISO());
  const sum = summarizeMonth(state, month);
  const today = todayISO();
  const in30 = (() => { const d = new Date(); d.setDate(d.getDate() + 30); return todayISO(d); })();
  const upcoming = state.bills
    .flatMap((b) => occurrences(b.nextDue, b.frequency, today, in30).map((date) => ({ b, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcomingTotal = upcoming.reduce((a, u) => a + u.b.amount, 0);

  const assets = state.accounts.filter((a) => !['credit', 'loan'].includes(a.kind)).reduce((s, a) => s + a.balance, 0);
  const liabilities =
    state.accounts.filter((a) => ['credit', 'loan'].includes(a.kind)).reduce((s, a) => s + a.balance, 0) +
    state.debts.filter((d) => !state.accounts.some((a) => a.name === d.name)).reduce((s, d) => s + d.balance, 0);

  const insights = savingsInsights(state, month);
  const topSpend = [...sum.lines].filter((l) => l.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 6);

  return (
    <div className="grid">
      <div className="stats span-all">
        <Stat label={`Income, ${monthLabel(month)}`} value={<Money c={sum.income} />} />
        <Stat label="Spent" value={<Money c={sum.spending} />} />
        <Stat label="Kept" value={<Money c={sum.income - sum.spending} signed />} tone={sum.income - sum.spending >= 0 ? 'pos' : 'neg'} />
        <Stat label="Left to assign" value={<Money c={sum.leftToAssign} signed />} tone={sum.leftToAssign < 0 ? 'neg' : undefined} />
        <Stat label="Net worth" value={<Money c={assets - liabilities} signed />} />
      </div>

      <Card title="Ways to save">
        {insights.length ? (
          <ul className="insights">
            {insights.map((i, k) => (
              <li key={k} className={i.kind}>{i.text}</li>
            ))}
          </ul>
        ) : (
          <Empty>Add transactions, bills and a budget to get suggestions.</Empty>
        )}
      </Card>

      <Card title={`Bills in the next 30 days (${upcoming.length})`} action={<Money c={upcomingTotal} />}>
        {upcoming.length ? (
          <table>
            <tbody>
              {upcoming.slice(0, 10).map(({ b, date }) => {
                const days = daysBetween(today, date);
                return (
                  <tr key={b.id + date}>
                    <td>{b.name}{b.autopay && <span className="tag">autopay</span>}</td>
                    <td className={`nowrap ${days <= 3 ? 'soon' : ''}`}>{days === 0 ? 'today' : `in ${days}d`}</td>
                    <td className="num"><Money c={b.amount} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No bills due. Add them on the Bills tab.</Empty>
        )}
      </Card>

      <Card title="Where the money went">
        {topSpend.length ? (
          <table>
            <tbody>
              {topSpend.map((l) => {
                return (
                  <tr key={l.categoryId}>
                    <td>{l.name}</td>
                    <td className="bar-cell"><Progress value={l.spent} max={Math.max(l.assigned + l.carryover, 1)} /></td>
                    <td className="num"><Money c={l.spent} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>No spending yet this month.</Empty>
        )}
      </Card>

      <Card title="Goals">
        {state.goals.length ? (
          state.goals.map((g) => (
            <div key={g.id} className="goal-row">
              <div className="row-between"><span>{g.name}</span><span><Money c={g.saved} /> / <Money c={g.target} /></span></div>
              <Progress value={g.saved} max={g.target} />
            </div>
          ))
        ) : (
          <Empty>No goals yet.</Empty>
        )}
      </Card>
    </div>
  );
}
