import { useState } from 'react';
import type { AppState } from '../lib/types';
import { savingsInsights } from '../lib/insights';
import { goalStatus, nextMilestone, weekSummary } from '../lib/week';
import { daysBetween, monthOf, todayISO } from '../lib/dates';
import { billsDue, checkInDue, dayLabel } from '../lib/checkin';
import { handlePayday, paydayDue, paydayMoves } from '../lib/nudges';
import { Card, Empty, Fold, Money, Progress } from './ui';
import { QuickAdd } from './QuickAdd';
import { funMoneyLeft, settleBalance } from '../lib/household';
import { uid } from '../lib/money';

type Go = (t: 'Home' | 'Budget' | 'Spending' | 'Bills' | 'Goals' | 'Check-in') => void;

const dueLabel = (days: number) => (days < 0 ? `Overdue ${-days} day${days === -1 ? '' : 's'}` : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `In ${days} days`);

export function Dashboard({ state, go, update, notify }: { state: AppState; go: Go; update: (fn: (s: AppState) => AppState) => void; notify: (text: string) => void }) {
  const [adding, setAdding] = useState(false);
  const today = todayISO();
  const week = weekSummary(state, today);
  const leftoverGoal = state.goals.find((g) => g.id === state.settings.leftoverGoalId) ?? state.goals[0];

  // Bills: anything overdue, then everything due in the next 14 days.
  const due = billsDue(state.bills, today).map(({ bill, date }) => ({ b: bill, date }));
  const ciDue = checkInDue(state, today);
  const [showAllDue, setShowAllDue] = useState(false);
  const payday = paydayDue(state.plans.nudges, today);
  const moves = payday ? paydayMoves(state) : [];
  const dueTotal = due.reduce((a, d) => a + d.b.amount, 0);

  const fun = funMoneyLeft(state, monthOf(today));
  const settle = settleBalance(state);
  const insights = savingsInsights(state, monthOf(today)).filter((i) => !/budgeted .* more than you've earned|has no job yet/.test(i.text));

  return (
    <div className="grid">
      <section className="card hero span-all" aria-labelledby="week-label">
        <div id="week-label" className="label">Left to spend this week</div>
        {week.hasPlan ? (
          <>
            <div className={`big ${week.left < 0 ? 'neg' : ''}`}>
              {week.left < 0 ? <><Money c={-week.left} /> over</> : <Money c={week.left} />}
            </div>
            <div className="sub">
              <Money c={week.spent} /> of <Money c={week.allowance} /> used on everyday spending · {week.daysLeft} day{week.daysLeft === 1 ? '' : 's'} left
            </div>
            <Progress value={week.spent} max={week.allowance} />
            {leftoverGoal && week.left > 0 && (
              <p className="sub">Leftover on Sunday goes to <strong>{leftoverGoal.name}</strong>.</p>
            )}
          </>
        ) : (
          <>
            <p className="sub">Plan your everyday spending (groceries, gas, eating out) in Budget, and this shows what's left each week.</p>
            <button className="primary" onClick={() => go('Budget')}>Plan this month</button>
          </>
        )}
        <button className="add-purchase" onClick={() => setAdding(true)}><span aria-hidden="true">+</span> Add a purchase</button>
      </section>
      {adding && <QuickAdd state={state} update={update} notify={notify} onClose={() => setAdding(false)} />}

      {payday && moves.length > 0 && (
        <Card title="Payday: move money to your goals">
          <ul className="list">
            {moves.map((m) => <li key={m.goalId}><span className="main">{m.name}</span><Money c={m.amount} /></li>)}
          </ul>
          <p className="note">Move these in your bank app, then tap Done to add them to your goals here.</p>
          <div className="form-row">
            <button onClick={() => update((s) => handlePayday(s, payday, true))}>Done, we moved it</button>
            <button className="link" onClick={() => update((s) => handlePayday(s, payday, false))}>Skip this payday</button>
          </div>
        </Card>
      )}

      <Card title="Next up" action={due.length ? <span className="muted small"><Money c={dueTotal} /> in 14 days</span> : undefined}>
        <div className="checkin-row">
          <div>
            <div className="title">Weekly check-in</div>
            <div className="muted small">Last check-in: {dayLabel(state.meta.lastCheckIn, today)} · about 5 minutes</div>
          </div>
          <button className={ciDue && week.hasPlan ? 'primary' : 'small'} onClick={() => go('Check-in')}>{ciDue ? 'Start' : 'Check in again'}</button>
        </div>
        {due.length ? (
          <ul className="list">
            {(showAllDue ? due : due.slice(0, 3)).map(({ b, date }) => {
              const days = daysBetween(today, date);
              return (
                <li key={b.id + date}>
                  <div className="main">
                    <span className="title">{b.name}</span>
                    <span className="meta">
                      <span className={days < 0 ? 'tag warn' : days <= 3 ? 'soon' : ''}>{dueLabel(days)}</span>
                      {b.autopay && <span className="tag">autopay</span>}
                      {b.reminder && <span className="tag">to-do</span>}
                    </span>
                  </div>
                  {b.reminder ? <span className="muted small">Reminder</span> : <Money c={b.amount} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Nothing due in the next two weeks. Add regular bills in Bills.</Empty>
        )}
        {due.length > 3 && (
          <button className="link" onClick={() => setShowAllDue(!showAllDue)}>{showAllDue ? 'Show fewer' : `Show all ${due.length} bills`}</button>
        )}
      </Card>

      <Card title="Goals">
        {state.goals.length ? (
          <ul className="list">
            {state.goals.map((g) => {
              const st = goalStatus(g, today);
              const ms = nextMilestone(g);
              return (
                <li key={g.id}>
                  <div className="main">
                    <div className="row-between">
                      <span className="title">{g.name}</span>
                      {st.kind === 'done' && <span className="tag good">✓ Reached</span>}
                      {st.kind === 'on-track' && <span className="tag good">✓ On track</span>}
                      {st.kind === 'behind' && <span className="tag warn">Behind by{"\u00a0"}<Money c={st.by} /></span>}
                    </div>
                    <Progress value={g.saved} max={g.target} />
                    <span className="meta">
                      <span><Money c={g.saved} /> of <Money c={g.target} /></span>
                      {(st.kind === 'on-track' || st.kind === 'behind') && <span>· <Money c={st.perWeek} />/week finishes on time</span>}
                      {st.kind === 'no-date' && <span>· {st.pct}% saved</span>}
                      {ms && st.kind !== 'done' && <span>· next milestone <Money c={ms} /></span>}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No goals yet. Add your house, kids or emergency fund in More → Goals.</Empty>
        )}
      </Card>

      {(state.settings.funMoney > 0 || state.settings.split !== 'off') && (
        <Card title="Just us">
          {state.settings.funMoney > 0 && (
            <ul className="list">
              {(['a', 'b'] as const).map((k) => (
                <li key={k}>
                  <div className="main"><span className="title">{state.settings.people[k]}'s fun money</span><span className="meta">No questions asked</span></div>
                  <span className={fun[k] < 0 ? 'neg' : ''}>{fun[k] < 0 ? <><Money c={-fun[k]} /> over</> : <><Money c={fun[k]} /> left</>}</span>
                </li>
              ))}
            </ul>
          )}
          {state.settings.split !== 'off' && (
            <div className="row-between settle">
              <span>
                {settle === 0 ? 'Shared costs are even.' : <>{state.settings.people[settle > 0 ? 'b' : 'a']} owes {state.settings.people[settle > 0 ? 'a' : 'b']} <strong><Money c={Math.abs(settle)} /></strong> for shared costs.</>}
              </span>
              {settle !== 0 && (
                <button className="small" onClick={() => update((s) => ({ ...s, settlements: [...s.settlements, { id: uid(), date: today, from: settle > 0 ? 'b' : 'a', amount: Math.abs(settle) }] }))}>Mark as settled</button>
              )}
            </div>
          )}
        </Card>
      )}

      {insights.length > 0 && (
        <Fold title="Ways to save" note={`${insights.length} idea${insights.length === 1 ? '' : 's'}`}>
          <ul className="insights">
            {insights.map((i, k) => <li key={k} className={i.kind}>{i.text}</li>)}
          </ul>
        </Fold>
      )}
    </div>
  );
}
