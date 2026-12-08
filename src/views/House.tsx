import type { AppState, HousePlan } from '../lib/types';
import { comfort, comfortablePrice, defaultHousePlan, houseCosts, SCENARIOS, weeksToGoal, type Comfort } from '../lib/house';
import { fig } from '../lib/figures';
import { Card, Money, MoneyInput, Progress } from './ui';
import { FigureList } from './Figures';

type Update = (fn: (s: AppState) => AppState) => void;

const COMFORT: Record<Comfort, { text: string; cls: string }> = {
  comfortable: { text: '✓ Comfortable', cls: 'good' },
  stretch: { text: 'A stretch', cls: 'warn' },
  over: { text: '! Over what lenders allow', cls: 'warn' },
};

const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n)}%`);
const years = (m: number) => (m % 12 === 0 ? `${m / 12} years` : `${(m / 12).toFixed(1)} years`);
const weeksText = (w: number | null) => (w === null ? 'Set a weekly amount to see when' : w === 0 ? 'You have enough saved' : w < 9 ? `About ${w} weeks` : w < 104 ? `About ${Math.round(w / 4.345)} months` : `About ${(w / 52).toFixed(1)} years`);

export function House({ state, update }: { state: AppState; update: Update }) {
  const plan: HousePlan = { ...defaultHousePlan(), ...state.plans.house };
  const set = (p: Partial<HousePlan>) => update((s) => ({ ...s, plans: { ...s.plans, house: { ...defaultHousePlan(), ...s.plans.house, ...p } } }));
  const c = houseCosts(plan, state);
  const level = comfort(c, state);
  const top = comfortablePrice(plan, state);
  const goal = state.goals.find((g) => g.id === plan.goalId) ?? state.goals.find((g) => /house|home/i.test(g.name)) ?? null;
  const weekly = goal ? state.plans.nudges?.weekly[goal.id] ?? 0 : 0;
  const setWeekly = (v: number) => goal && update((s) => ({ ...s, plans: { ...s.plans, nudges: { payday: null, raise: null, ...s.plans.nudges, weekly: { ...(s.plans.nudges?.weekly ?? {}), [goal.id]: v } } } }));
  const weeks = goal ? weeksToGoal(c.cash.total, goal.saved, weekly) : null;
  const philly = plan.place === 'philly';

  return (
    <div className="stack">
      <Card title="The house you're picturing">
        <div className="fields">
          <label>Price<MoneyInput label="Price" value={plan.price} onChange={(v) => set({ price: v })} /></label>
          <label>Where
            <select value={plan.place} onChange={(e) => set({ place: e.target.value as HousePlan['place'] })}>
              <option value="philly">Philadelphia</option>
              <option value="suburb">Suburbs</option>
            </select>
          </label>
          <label>Loan
            <select value={plan.loan} onChange={(e) => set({ loan: e.target.value as HousePlan['loan'] })}>
              <option value="conventional">Conventional</option>
              <option value="fha">FHA</option>
            </select>
          </label>
          <label>Down payment
            <select value={plan.downPct} onChange={(e) => set({ downPct: Number(e.target.value) })}>
              {[3, 3.5, 5, 10, 15, 20].map((d) => <option key={d} value={d}>{d}%</option>)}
            </select>
          </label>
          <label>HOA or condo fee / month<MoneyInput label="HOA per month" value={plan.hoa} onChange={(v) => set({ hoa: v })} /></label>
          <label>Your pay together, before taxes / year<MoneyInput label="Gross pay per year" value={plan.grossIncome} onChange={(v) => set({ grossIncome: v })} /></label>
          <label>Car, card and other debt payments / month<MoneyInput label="Other debts per month" value={plan.otherDebts} onChange={(v) => set({ otherDebts: v })} /></label>
          <label>Student loans owed<MoneyInput label="Student loan balance" value={plan.studentBalance} onChange={(v) => set({ studentBalance: v })} /></label>
          <label>Student loan payment / month<MoneyInput label="Student loan payment" value={plan.studentPayment} onChange={(v) => set({ studentPayment: v })} /></label>
        </div>
        {plan.loan === 'fha' && plan.downPct < 3.5 && <p className="note">FHA needs at least 3.5% down, so this uses 3.5%.</p>}
      </Card>

      <section className="card hero">
        <div className="label">About this much a month</div>
        <div className="big"><Money c={c.monthly} /></div>
        {level && <span className={`tag ${COMFORT[level].cls}`}>{COMFORT[level].text}</span>}
        <ul className="list breakdown">
          <li><span className="main">Loan payment<span className="meta"><Money c={c.loanAmount} /> at {fig(state, 'rate')}% for 30 years</span></span><Money c={c.pi} /></li>
          <li><span className="main">Property tax{philly ? ' (after the Homestead Exemption)' : ''}</span><Money c={c.tax} /></li>
          <li><span className="main">Homeowners insurance</span><Money c={c.insurance} /></li>
          {c.mi > 0 && (
            <li>
              <span className="main">Mortgage insurance<span className="meta">{c.miEnds === 'life' ? 'For the life of the loan unless you refinance' : typeof c.miEnds === 'number' ? `Ends after about ${years(c.miEnds)}` : ''}</span></span>
              <Money c={c.mi} />
            </li>
          )}
          {c.hoa > 0 && <li><span className="main">HOA</span><Money c={c.hoa} /></li>}
        </ul>
        {c.front !== null ? (
          <p className="sub">
            Housing is {pct(c.front)} of your pay before taxes (comfortable is 28% or less). All debts together are {pct(c.back)} (comfortable is 36%; lenders allow up to {fig(state, 'dtiMax')}%).
            {top !== null && <> Comfortable up to about <strong><Money c={top} /></strong>.</>}
          </p>
        ) : (
          <p className="sub">Add your pay above to see whether this is comfortable.</p>
        )}
        {plan.studentBalance > 0 && (
          <p className="sub">
            Lenders count your student loans as <Money c={c.studentCounted} /> a month.
            {plan.studentPayment === 0 && (plan.loan === 'fha' ? ` FHA counts ${fig(state, 'fhaStudent')}% of the balance when the payment is $0. A conventional loan can count a documented $0 payment.` : ' A conventional loan can count a documented $0 income-driven payment.')}
          </p>
        )}
      </section>

      <Card title="Cash you need to buy">
        <ul className="list breakdown">
          <li><span className="main">Down payment ({Math.max(plan.loan === 'fha' ? 3.5 : 3, plan.downPct)}%)</span><Money c={c.cash.down} /></li>
          <li><span className="main">Transfer tax, buyer's half{philly ? ' (no first-time buyer discount)' : ''}</span><Money c={c.cash.transferTax} /></li>
          <li><span className="main">Other closing costs</span><Money c={c.cash.closing} /></li>
          <li><span className="main">Savings to keep after moving in ({fig(state, 'reserves')} months)</span><Money c={c.cash.reserves} /></li>
          <li className="total-row"><span className="main">Total</span><Money c={c.cash.total} /></li>
        </ul>
        {goal ? (
          <>
            <p><strong>{goal.name}</strong>: <Money c={goal.saved} /> saved of <Money c={c.cash.total} /></p>
            <Progress value={goal.saved} max={c.cash.total} />
            <div className="fields">
              <label>We'll save each week<MoneyInput label="Weekly saving for the house" value={weekly} onChange={setWeekly} /></label>
              <label>Goal
                <select value={goal.id} onChange={(e) => set({ goalId: e.target.value })}>
                  {state.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </label>
            </div>
            <p className="sub">{weeksText(weeks)}{weeks ? ` at $${(weekly / 100).toLocaleString('en-US')} a week.` : '.'}</p>
            {goal.target !== c.cash.total && (
              <button className="primary" onClick={() => update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === goal.id ? { ...g, target: c.cash.total } : g)) }))}>
                Set {goal.name} to <Money c={c.cash.total} />
              </button>
            )}
          </>
        ) : (
          <p className="note">Add a house goal in More → Goals to track this.</p>
        )}
      </Card>

      <Card title="Compare down payments">
        <ul className="list">
          {SCENARIOS.map((sc) => {
            const x = houseCosts({ ...plan, downPct: sc.downPct, loan: sc.loan }, state);
            const lv = comfort(x, state);
            return (
              <li key={sc.label}>
                <div className="main">
                  <span className="title">{sc.label}</span>
                  <span className="meta">Cash <Money c={x.cash.total} /> · {x.miEnds === 'life' ? 'insurance for life' : x.mi ? 'insurance ends later' : 'no mortgage insurance'}</span>
                </div>
                <div className="end">
                  <span><Money c={x.monthly} />/mo</span>
                  {lv && <span className={`tag ${COMFORT[lv].cls}`}>{COMFORT[lv].text}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <FigureList state={state} update={update} ids={['rate', philly ? 'phlTransfer' : 'subTransfer', philly ? 'phlPropTax' : 'subPropTax', ...(philly ? ['phlHomestead'] : []), 'insurance', 'pmi', 'fhaUpfront', 'fhaAnnual', 'closing', 'reserves', 'dtiMax', 'fhaStudent']} />
      <p className="note">These are estimates to plan with, not advice. Your lender's Loan Estimate has the real numbers.</p>
    </div>
  );
}
