import { useState } from 'react';
import type { AppState, Debt } from '../lib/types';
import { simulatePayoff } from '../lib/debts';
import { formatCents, parseMoney, uid } from '../lib/money';
import { Card, Empty, Money, MoneyInput, Stat } from './ui';

type Update = (fn: (s: AppState) => AppState) => void;

const monthsToText = (m: number) => (m >= 12 ? `${Math.floor(m / 12)}y ${m % 12}m` : `${m}m`);

export function Debts({ state, update }: { state: AppState; update: Update }) {
  const [d, setD] = useState({ name: '', balance: '', apr: '', min: '', forgiveness: false });
  const { extraDebtPayment: extra, strategy } = state.settings;
  const payoffDebts = state.debts.filter((x) => !x.forgivenessTrack);
  const plan = simulatePayoff(payoffDebts, extra, strategy);
  const baseline = simulatePayoff(payoffDebts, 0, strategy);
  const other = simulatePayoff(payoffDebts, extra, strategy === 'avalanche' ? 'snowball' : 'avalanche');

  const add = () => {
    const balance = parseMoney(d.balance);
    const minPayment = parseMoney(d.min);
    const apr = parseFloat(d.apr);
    if (!d.name || balance === null || minPayment === null || !Number.isFinite(apr)) return;
    const debt: Debt = { id: uid(), name: d.name, balance, apr, minPayment, forgivenessTrack: d.forgiveness };
    update((s) => ({ ...s, debts: [...s.debts, debt] }));
    setD({ name: '', balance: '', apr: '', min: '', forgiveness: false });
  };
  const patch = (id: string, p: Partial<Debt>) => update((s) => ({ ...s, debts: s.debts.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const setSettings = (p: Partial<AppState['settings']>) => update((s) => ({ ...s, settings: { ...s.settings, ...p } }));
  const name = (id: string) => state.debts.find((x) => x.id === id)?.name ?? '';

  return (
    <div className="stack">
      <div className="stats">
        <Stat label="Total debt" value={<Money c={state.debts.reduce((a, x) => a + x.balance, 0)} />} />
        <Stat label="Debt-free in (excl. forgiveness)" value={plan.stalled ? 'never at this rate' : monthsToText(plan.months)} />
        <Stat label="Interest you'll pay" value={<Money c={plan.totalInterest} />} />
        <Stat label="Interest saved by extra payment" value={<Money c={Math.max(0, baseline.totalInterest - plan.totalInterest)} />} tone="pos" />
      </div>
      <Card title="Payoff plan">
        <div className="form-row">
          <label>Extra per month on top of minimums<MoneyInput label="Extra payment" value={extra} onChange={(c) => setSettings({ extraDebtPayment: c })} /></label>
          <label>Strategy
            <select value={strategy} onChange={(e) => setSettings({ strategy: e.target.value as 'avalanche' | 'snowball' })}>
              <option value="avalanche">Highest interest first (saves the most)</option>
              <option value="snowball">Smallest balance first (quick wins)</option>
            </select>
          </label>
        </div>
        {payoffDebts.length > 0 && (
          <>
            <ol>
              {plan.order.map((id) => (
                <li key={id}>{name(id)}: paid off in {plan.payoffMonth[id] ? monthsToText(plan.payoffMonth[id]) : 'more than 50 years'}</li>
              ))}
            </ol>
            <p className="hint">
              The other order would take {monthsToText(other.months)} and cost{' '}
              {formatCents(other.totalInterest)} in interest, versus {formatCents(plan.totalInterest)} with your choice.
            </p>
          </>
        )}
      </Card>
      <Card title="Debts">
        {state.debts.length ? (
          <ul className="list">
            {state.debts.map((x) => (
              <li key={x.id}>
                <div className="main">
                  <span className="title">{x.name}</span>
                  <span className="meta"><span>{x.apr}% interest · <Money c={x.minPayment} />/mo minimum</span></span>
                  <label className="meta inline-check"><input type="checkbox" checked={!!x.forgivenessTrack} onChange={(e) => patch(x.id, { forgivenessTrack: e.target.checked })} />On a forgiveness track (PSLF)</label>
                  {x.note && <span className="meta">{x.note}</span>}
                </div>
                <MoneyInput label={`${x.name} balance`} value={x.balance} onChange={(c) => patch(x.id, { balance: c })} />
                <button className="link" aria-label={`Delete ${x.name}`} onClick={() => update((s) => ({ ...s, debts: s.debts.filter((y) => y.id !== x.id) }))}>✕</button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No debts added.</Empty>
        )}
        <div className="form-row">
          <input placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <input placeholder="Balance" inputMode="decimal" value={d.balance} onChange={(e) => setD({ ...d, balance: e.target.value })} />
          <input placeholder="APR %" inputMode="decimal" value={d.apr} onChange={(e) => setD({ ...d, apr: e.target.value })} />
          <input placeholder="Min payment" inputMode="decimal" value={d.min} onChange={(e) => setD({ ...d, min: e.target.value })} />
          <label className="check"><input type="checkbox" checked={d.forgiveness} onChange={(e) => setD({ ...d, forgiveness: e.target.checked })} />PSLF / forgiveness</label>
          <button className="primary" onClick={add}>Add debt</button>
        </div>
        <p className="hint">
          Loans on a forgiveness track (like PSLF) are left out of the payoff plan, because paying
          extra on them usually doesn't help: the remaining balance is forgiven after 120 qualifying payments. Keep making the
          required payment on an eligible plan and certify your employment each year.
        </p>
      </Card>
    </div>
  );
}
