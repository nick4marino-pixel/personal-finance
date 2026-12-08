import type { AppState, KidsPlan, LeavePlan } from '../lib/types';
import { birthCash, childcareYear, defaultKidsPlan, fmlaWarning, kidReminderDue, KID_REMINDERS, kidsFundTarget, leaveGap } from '../lib/kids';
import { hasReminder, reminderBill } from '../lib/reminders';
import { todayISO } from '../lib/dates';
import { uid } from '../lib/money';
import { Card, Money, MoneyInput, Progress } from './ui';
import { FigureList } from './Figures';

type Update = (fn: (s: AppState) => AppState) => void;

export function Kids({ state, update }: { state: AppState; update: Update }) {
  const today = todayISO();
  const plan: KidsPlan = { ...defaultKidsPlan(), ...state.plans.kids };
  const set = (p: Partial<KidsPlan>) => update((s) => ({ ...s, plans: { ...s.plans, kids: { ...defaultKidsPlan(), ...s.plans.kids, ...p } } }));
  const setLeave = (who: 'a' | 'b', p: Partial<LeavePlan>) => set({ leave: { ...plan.leave, [who]: { ...plan.leave[who], ...p } } });
  const birth = birthCash(state);
  const care = childcareYear(plan, state);
  const target = kidsFundTarget(plan, state);
  const warn = fmlaWarning(plan);
  const goal = state.goals.find((g) => /baby|kid|child/i.test(g.name)) ?? null;
  const people = state.settings.people;

  return (
    <div className="stack">
      <Card title="Cash for the birth">
        <ul className="list breakdown">
          <li><span className="main">Hospital, with work insurance (out of pocket)</span><Money c={birth.hospital} /></li>
          <li><span className="main">Gear for the first year</span><Money c={birth.gear} /></li>
          <li className="total-row"><span className="main">Total</span><Money c={birth.total} /></li>
        </ul>
        <p className="note">Check your health plan's deductible and out-of-pocket maximum. That's the most the birth can cost you in a plan year.</p>
      </Card>

      <Card title="Time off">
        <p className="hint">Pennsylvania has no paid family leave. Time off is your sick days and any sick bank, then unpaid FMLA weeks. Check your contract for what your district allows.</p>
        {(['a', 'b'] as const).map((who) => {
          const gap = leaveGap(plan.leave[who]);
          return (
            <div key={who} className="leave">
              <strong>{people[who]}</strong>
              <div className="fields">
                <label>Paid sick days
                  <input inputMode="numeric" defaultValue={plan.leave[who].paidDays} key={`p${plan.leave[who].paidDays}`} onBlur={(e) => setLeave(who, { paidDays: Math.max(0, Math.round(Number(e.target.value) || 0)) })} />
                </label>
                <label>Unpaid weeks
                  <input inputMode="numeric" defaultValue={plan.leave[who].unpaidWeeks} key={`u${plan.leave[who].unpaidWeeks}`} onBlur={(e) => setLeave(who, { unpaidWeeks: Math.max(0, Number(e.target.value) || 0) })} />
                </label>
                <label>Pay per work day<MoneyInput label={`${people[who]} pay per day`} value={plan.leave[who].dailyPay} onChange={(v) => setLeave(who, { dailyPay: v })} /></label>
              </div>
              <p className="sub">{gap.paidWeeks + gap.unpaidWeeks} weeks off. {gap.lost > 0 ? <>Pay you'd miss: <strong><Money c={gap.lost} /></strong>.</> : 'No missed pay.'}</p>
            </div>
          );
        })}
        <label className="check"><input type="checkbox" checked={plan.sameEmployer} onChange={(e) => set({ sameEmployer: e.target.checked })} />We work for the same employer</label>
        {warn && <p className="err">! {warn}</p>}
      </Card>

      <Card title="Childcare">
        <div className="fields">
          <label className="wide">Your quote per year (leave at 0 to use the PA average)<MoneyInput label="Childcare quote per year" value={plan.careCost} onChange={(v) => set({ careCost: v })} /></label>
        </div>
        <p>About <strong><Money c={Math.round(care / 52)} /> a week</strong> (<Money c={Math.round(care / 12)} /> a month){plan.careCost ? '' : ', the PA average for infant center care. Philadelphia centers likely cost more, so ask for quotes'}.</p>
        <p className="note">Childcare is the biggest new monthly cost. Practicing it early helps: move the weekly amount to savings for a few months before the baby comes. Two teaching salaries are likely over the Child Care Works income limit.</p>
      </Card>

      <Card title="Kids fund">
        <p>Birth cash plus missed pay: <strong><Money c={target} /></strong></p>
        {goal ? (
          <>
            <p className="sub"><strong>{goal.name}</strong>: <Money c={goal.saved} /> saved of <Money c={goal.target} /></p>
            <Progress value={goal.saved} max={target} />
            {goal.target !== target && (
              <button className="primary" onClick={() => update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === goal.id ? { ...g, target } : g)) }))}>
                Set {goal.name} to <Money c={target} />
              </button>
            )}
          </>
        ) : (
          <p className="note">Add a goal with "baby" or "kids" in its name in More → Goals to track this.</p>
        )}
      </Card>

      <Card title="After the baby">
        <label className="form-row"><span className="muted small">Due date</span><input type="date" value={plan.dueDate ?? ''} onChange={(e) => set({ dueDate: e.target.value || undefined })} /></label>
        <ul className="list">
          {KID_REMINDERS.map((r) => {
            const due = kidReminderDue(r, plan.dueDate, today);
            const added = hasReminder(state, r.name);
            return (
              <li key={r.key}>
                <div className="main">
                  <a className="title" href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a>
                  <span className="note">{r.note}</span>
                </div>
                {added ? (
                  <span className="tag good">✓ In Bills</span>
                ) : (
                  <button className="small" disabled={r.afterBirthDays !== null && !plan.dueDate} onClick={() => update((s) => ({ ...s, bills: [...s.bills, reminderBill(r, null, due, uid())] }))}>
                    Remind me
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {!plan.dueDate && <p className="note">Add a due date to set the reminders that follow the birth.</p>}
      </Card>

      <FigureList state={state} update={update} ids={['birthCost', 'babyGear', 'infantCare', 'pa529', 'scholars', 'trumpSeed']} />
      <p className="note">These are estimates to plan with, not advice.</p>
    </div>
  );
}
