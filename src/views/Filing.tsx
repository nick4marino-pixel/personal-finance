import type { AppState, FilingPlan } from '../lib/types';
import { compareFiling, defaultFilingPlan, RAP_SOURCE } from '../lib/filing';
import { Card, Money, MoneyInput } from './ui';
import { FigureList } from './Figures';

type Update = (fn: (s: AppState) => AppState) => void;

/** Yearly "file jointly or separately?" check for PSLF borrowers. */
export function Filing({ state, update }: { state: AppState; update: Update }) {
  const plan: FilingPlan = { ...defaultFilingPlan(), ...state.plans.filing };
  const set = (p: Partial<FilingPlan>) => update((s) => ({ ...s, plans: { ...s.plans, filing: { ...defaultFilingPlan(), ...s.plans.filing, ...p } } }));
  const both = <K extends 'agi' | 'loans' | 'standard'>(k: K, who: 'a' | 'b', v: number) => set({ [k]: { ...plan[k], [who]: v } } as Partial<FilingPlan>);
  const people = state.settings.people;
  const c = compareFiling(plan, state);
  const hasLoans = plan.loans.a + plan.loans.b > 0;
  const ready = hasLoans && plan.agi.a + plan.agi.b > 0;

  return (
    <div className="stack">
      <Card title="File taxes jointly or separately?">
        <p className="hint">Once you're married, income-driven loan payments depend on how you file. Filing separately leaves the other person's income out, which can lower payments (and PSLF forgives what's left), but it usually costs more in tax. Check this each year before you file.</p>
        <div className="fields">
          {(['a', 'b'] as const).map((who) => (
            <div key={who} className="wide person-fields">
              <strong>{people[who]}</strong>
              <div className="fields">
                <label>Income (AGI) / year<MoneyInput label={`${people[who]} AGI`} value={plan.agi[who]} onChange={(v) => both('agi', who, v)} /></label>
                <label>Federal loans owed<MoneyInput label={`${people[who]} federal loans`} value={plan.loans[who]} onChange={(v) => both('loans', who, v)} /></label>
                {plan.plan === 'ibr' && <label>10-year standard payment / month<MoneyInput label={`${people[who]} standard payment`} value={plan.standard[who]} onChange={(v) => both('standard', who, v)} /></label>}
              </div>
            </div>
          ))}
          <label>Kids you claim
            <select value={plan.dependents} onChange={(e) => set({ dependents: Number(e.target.value) })}>
              {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Repayment plan
            <select value={plan.plan} onChange={(e) => set({ plan: e.target.value as FilingPlan['plan'] })}>
              <option value="rap">RAP (Repayment Assistance Plan)</option>
              <option value="ibr">IBR (Income-Based Repayment)</option>
            </select>
          </label>
          <label className="wide">Extra tax per year from filing separately (from tax software or a preparer)<MoneyInput label="Extra tax filing separately" value={plan.extraTax} onChange={(v) => set({ extraTax: v })} /></label>
        </div>
      </Card>

      {ready ? (
        <section className="card hero">
          <div className="label">Loan payments per month</div>
          <ul className="list breakdown">
            <li><span className="main">Filing jointly<span className="meta">{people.a} <Money c={c.joint.a} /> · {people.b} <Money c={c.joint.b} /></span></span><Money c={c.joint.total} /></li>
            <li><span className="main">Filing separately<span className="meta">{people.a} <Money c={c.separate.a} /> · {people.b} <Money c={c.separate.b} /></span></span><Money c={c.separate.total} /></li>
            <li><span className="main">Lower loan payments a year by filing separately</span><Money c={c.loanSavings} /></li>
            <li><span className="main">Extra tax a year</span>{plan.extraTax ? <Money c={plan.extraTax} /> : <span className="muted small">Not entered</span>}</li>
            <li className="total-row">
              <span className="main">{c.net > 0 ? 'Separately comes out ahead by' : c.net < 0 ? 'Jointly comes out ahead by' : 'About even'}</span>
              {c.net !== 0 && <Money c={Math.abs(c.net)} />}
            </li>
          </ul>
          {!plan.extraTax && <p className="sub">Run your return both ways in tax software, or ask a preparer, and enter the difference above. Without it this only shows the loan side.</p>}
          <p className="sub">Filing separately can also cost you the childcare credit, halve a Dependent Care FSA, and limit Roth IRA and education credits. A lower loan payment can also help a conventional mortgage application.</p>
        </section>
      ) : (
        <Card title="Comparison"><p className="empty">Add each person's income and federal loans to compare.</p></Card>
      )}

      <FigureList state={state} update={update} ids={['pov2', 'povEach', 'ibrPct']} title="Numbers this uses" />
      <p className="note">
        RAP: 1% to 10% of all income by $10,000 bracket, minus $50 a month per kid, at least $10 (<a href={RAP_SOURCE} target="_blank" rel="noopener noreferrer">Edfinancial</a>). When you file jointly and both have loans, this splits the payment by each person's share of the loans; your servicer's number may differ. This is an estimate, not advice. Check with a tax preparer.
      </p>
    </div>
  );
}
