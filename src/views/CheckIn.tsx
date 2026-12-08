import { useState } from 'react';
import type { AppState } from '../lib/types';
import { billsDue, dayLabel, finishCheckIn, handleLeftover, monthReview, reviewWeek, showMonthReview, spendingBetween, weekLeftover } from '../lib/checkin';
import { daysBetween, monthLabel, monthOf, shiftMonth, todayISO } from '../lib/dates';
import { goalStatus, nextMilestone, weekSummary, addDays } from '../lib/week';
import { Card, Empty, Money, Progress } from './ui';

type Update = (fn: (s: AppState) => AppState) => void;
type Go = (t: 'Home' | 'Spending' | 'Budget' | 'Bills' | 'Goals') => void;

const STEPS = ['Import', 'Where it went', 'Coming up', 'Leftover', 'Goals'] as const;
const short = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** The five-minute weekly check-in: five short steps, one screen each. */
export function CheckIn({ state, update, go }: { state: AppState; update: Update; go: Go }) {
  const today = todayISO();
  const [step, setStep] = useState(0);
  const wk = reviewWeek(today);
  const defaultGoal = state.goals.find((g) => g.id === state.settings.leftoverGoalId) ?? state.goals[0];
  const [goalId, setGoalId] = useState(defaultGoal?.id ?? '');
  const last = step === STEPS.length - 1;
  const next = () => {
    if (last) {
      update((s) => finishCheckIn(s, today));
      go('Home');
    } else {
      setStep(step + 1);
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="stack checkin">
      <ol className="stepper" aria-label="Check-in steps">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}>
            <button className="link" onClick={() => setStep(i)} aria-label={`Step ${i + 1}: ${s}`}>
              <span className="dot">{i < step ? '✓' : i + 1}</span>
              <span className="name">{s}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="muted small">Week of {short(wk.start)} to {short(wk.end)} · last check-in {dayLabel(state.meta.lastCheckIn, today)}</p>

      {step === 0 && <ImportStep state={state} go={go} today={today} />}
      {step === 1 && <WhereStep state={state} wk={wk} go={go} />}
      {step === 2 && <ComingStep state={state} today={today} />}
      {step === 3 && <LeftoverStep state={state} update={update} start={wk.start} goalId={goalId} setGoalId={setGoalId} />}
      {step === 4 && <GoalsStep state={state} today={today} />}

      <div className="form-row step-nav">
        {step > 0 && <button onClick={() => setStep(step - 1)}>Back</button>}
        <button className="primary" onClick={next}>{last ? 'Finish check-in' : 'Next'}</button>
      </div>
    </div>
  );
}

function ImportStep({ state, go, today }: { state: AppState; go: Go; today: string }) {
  const newest = new Map<string, string>();
  for (const t of state.transactions) if (!newest.has(t.accountId) || t.date > newest.get(t.accountId)!) newest.set(t.accountId, t.date);
  const accts = state.accounts.filter((a) => a.kind !== 'loan' && a.kind !== 'investment');
  return (
    <Card title="1. Bring in this week's purchases">
      <p>Download a CSV from each bank and card, import it in Spending, then delete the file.</p>
      {accts.length ? (
        <ul className="list">
          {accts.map((a) => {
            const d = newest.get(a.id);
            const stale = (a.kind === 'checking' || a.kind === 'credit') && (!d || daysBetween(d, today) > 7);
            return (
              <li key={a.id}>
                <div className="main"><span className="title">{a.name}</span><span className="meta">{d ? `Newest purchase ${short(d)}` : 'Nothing imported yet'}</span></div>
                {stale ? <span className="tag warn">Needs import</span> : d ? <span className="tag good">✓ Up to date</span> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>No accounts yet. Add them in More → Settings.</Empty>
      )}
      <button onClick={() => go('Spending')}>Go to Spending to import</button>
    </Card>
  );
}

function WhereStep({ state, wk, go }: { state: AppState; wk: { start: string; end: string }; go: Go }) {
  const sp = spendingBetween(state, wk.start, wk.end);
  const w = weekSummary(state, wk.end);
  const max = sp.lines[0]?.amount ?? 0;
  return (
    <Card title="2. Where it went">
      {w.hasPlan && (
        <p>
          Everyday spending: <strong><Money c={w.spent} /></strong> of <Money c={w.allowance} />{' '}
          {w.left >= 0 ? <span className="muted">(<Money c={w.left} /> left)</span> : <span className="neg">(<Money c={-w.left} /> over)</span>}
        </p>
      )}
      {sp.lines.length ? (
        <ul className="bars">
          {sp.lines.slice(0, 8).map((l) => (
            <li key={l.name}>
              <div className="row-between"><span>{l.name}</span><Money c={l.amount} /></div>
              <Progress value={l.amount} max={max} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No purchases this week yet. Import a CSV first, or add cash purchases in Spending.</Empty>
      )}
      <p className="muted small">Total money out: <Money c={sp.total} /> (not counting transfers and card payments). Fun money shows as one total.</p>
      {sp.uncategorized > 0 && (
        <p>
          {sp.uncategorized} purchase{sp.uncategorized === 1 ? ' needs' : 's need'} a category.{' '}
          <button className="link" onClick={() => go('Spending')}>Sort them in Spending</button>
        </p>
      )}
    </Card>
  );
}

function ComingStep({ state, today }: { state: AppState; today: string }) {
  const due = billsDue(state.bills, today);
  const total = due.reduce((a, d) => a + d.bill.amount, 0);
  return (
    <Card title="3. Coming up" action={due.length ? <span className="muted"><Money c={total} /> in 14 days</span> : undefined}>
      {due.length ? (
        <ul className="list">
          {due.map(({ bill, date }) => {
            const days = daysBetween(today, date);
            return (
              <li key={bill.id + date}>
                <div className="main">
                  <span className="title">{bill.name}</span>
                  <span className="meta">
                    <span className={days < 0 ? 'tag warn' : ''}>{days < 0 ? `Overdue since ${short(date)}` : short(date)}</span>
                    {bill.reminder ? <span className="tag">to-do</span> : bill.autopay ? <span className="tag">autopay</span> : <span className="tag">pay by hand</span>}
                  </span>
                  {bill.reminder && bill.note && <span className="note">{bill.note}</span>}
                </div>
                {bill.reminder ? <span className="muted small">Reminder</span> : <Money c={bill.amount} />}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Nothing due in the next two weeks.</Empty>
      )}
      <p className="muted small">Make sure the account each bill comes out of has enough in it.</p>
    </Card>
  );
}

function LeftoverStep({ state, update, start, goalId, setGoalId }: { state: AppState; update: Update; start: string; goalId: string; setGoalId: (id: string) => void }) {
  const done = state.meta.leftovers?.[start];
  const left = weekLeftover(state, start);
  const goal = state.goals.find((g) => g.id === goalId);
  const w = weekSummary(state, addDays(start, 6));
  return (
    <Card title="4. Leftover">
      {done ? (
        done.goalId ? (
          <p className="good-text">✓ Moved <Money c={done.amount} /> to <strong>{state.goals.find((g) => g.id === done.goalId)?.name ?? 'a goal'}</strong>. Move the same amount to savings in your bank app if you haven't yet.</p>
        ) : (
          <p>✓ Rolled over. It stays in your everyday spending.</p>
        )
      ) : !w.hasPlan ? (
        <Empty>Plan your everyday spending in Budget to see what's left each week.</Empty>
      ) : left <= 0 ? (
        <p>You went <span className="neg"><Money c={-left} /> over</span> on everyday spending. Nothing to move this week. It comes out of what's left in Budget.</p>
      ) : (
        <>
          <p>You have <strong><Money c={left} /></strong> left from everyday spending.</p>
          {state.goals.length > 0 ? (
            <>
              <label className="form-row">
                <span className="muted small">Send it to</span>
                <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  {state.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </label>
              <div className="form-row">
                <button onClick={() => update((s) => handleLeftover(s, start, goalId, left))} disabled={!goal}>Move <Money c={left} /> to {goal?.name ?? 'goal'}</button>
                <button onClick={() => update((s) => handleLeftover(s, start, null, 0))}>Roll it over</button>
              </div>
              <p className="muted small">Moving adds it to the goal here. Then move the money to savings in your bank app.</p>
            </>
          ) : (
            <Empty>Add a goal in More → Goals to send leftovers there.</Empty>
          )}
        </>
      )}
    </Card>
  );
}

function GoalsStep({ state, today }: { state: AppState; today: string }) {
  const review = showMonthReview(state, today) ? monthReview(state, shiftMonth(monthOf(today), -1)) : null;
  return (
    <>
      <Card title="5. Goal progress">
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
                      {st.kind === 'behind' && <span className="tag warn">Behind by{' '}<Money c={st.by} /></span>}
                    </div>
                    <Progress value={g.saved} max={g.target} />
                    <span className="meta">
                      <span><Money c={g.saved} /> of <Money c={g.target} /></span>
                      {(st.kind === 'on-track' || st.kind === 'behind') && <span>· <Money c={st.perWeek} /> a week finishes {g.name} on time</span>}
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
      {review && (
        <Card title={`${monthLabel(review.month)} in review`}>
          <ul className="list">
            <li><div className="main"><span className="title">Money in</span></div><Money c={review.income} /></li>
            <li>
              <div className="main"><span className="title">Money out</span>
                {review.change !== null && review.change !== 0 && (
                  <span className="meta">{review.change > 0 ? <><Money c={review.change} /> more than the month before</> : <><Money c={-review.change} /> less than the month before</>}</span>
                )}
              </div>
              <Money c={review.spending} />
            </li>
            {review.toGoals > 0 && <li><div className="main"><span className="title">Weekly leftovers sent to goals</span></div><Money c={review.toGoals} /></li>}
          </ul>
          {review.top.length > 0 && <p className="small">Biggest: {review.top.map((t, i) => <span key={t.name}>{i ? ', ' : ''}{t.name} <Money c={t.amount} /></span>)}</p>}
          {review.overPlan.length > 0 && (
            <p className="small">Went over plan: {review.overPlan.slice(0, 3).map((t, i) => <span key={t.name}>{i ? ', ' : ''}{t.name} <span className="neg">(<Money c={t.amount} /> over)</span></span>)}. Worth adjusting next month's plan in Budget.</p>
          )}
        </Card>
      )}
    </>
  );
}
