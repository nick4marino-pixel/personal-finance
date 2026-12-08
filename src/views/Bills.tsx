import { useState } from 'react';
import type { AppState, Bill, Frequency } from '../lib/types';
import { advance, daysBetween, todayISO } from '../lib/dates';
import { monthlyCost } from '../lib/insights';
import { parseMoney, uid } from '../lib/money';
import { Card, Empty, Money, Stat } from './ui';

type Update = (fn: (s: AppState) => AppState) => void;
const freqs: Frequency[] = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'];

export function Bills({ state, update }: { state: AppState; update: Update }) {
  const today = todayISO();
  const blank = { name: '', amount: '', frequency: 'monthly' as Frequency, nextDue: today, autopay: false, isSubscription: false };
  const [d, setD] = useState(blank);

  const add = () => {
    const amount = parseMoney(d.amount);
    if (!d.name || amount === null) return;
    const bill: Bill = { id: uid(), name: d.name, amount: Math.abs(amount), frequency: d.frequency, nextDue: d.nextDue, categoryId: d.isSubscription ? 'subscriptions' : null, autopay: d.autopay, isSubscription: d.isSubscription };
    update((s) => ({ ...s, bills: [...s.bills, bill] }));
    setD(blank);
  };
  const patch = (id: string, p: Partial<Bill>) => update((s) => ({ ...s, bills: s.bills.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
  const markPaid = (b: Bill) => patch(b.id, { nextDue: advance(b.nextDue, b.frequency) });

  const bills = [...state.bills].sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  const monthly = state.bills.reduce((a, b) => a + monthlyCost(b.amount, b.frequency), 0);
  const subs = state.bills.filter((b) => b.isSubscription);
  const subsMonthly = subs.reduce((a, b) => a + monthlyCost(b.amount, b.frequency), 0);
  const cancelYearly = subs.filter((b) => b.audit === 'cancel').reduce((a, b) => a + monthlyCost(b.amount, b.frequency) * 12, 0);

  return (
    <div className="stack">
      <div className="stats">
        <Stat label="Bills per month (avg)" value={<Money c={monthly} />} />
        <Stat label="Subscriptions per month" value={<Money c={subsMonthly} />} />
        <Stat label="Saved/yr by cancelling marked subs" value={<Money c={cancelYearly} />} tone={cancelYearly ? 'pos' : undefined} />
      </div>
      <Card title="Add a bill or subscription">
        <div className="form-row">
          <input placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <input placeholder="Amount" inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} />
          <select value={d.frequency} onChange={(e) => setD({ ...d, frequency: e.target.value as Frequency })}>{freqs.map((f) => <option key={f}>{f}</option>)}</select>
          <label>Next due<input type="date" value={d.nextDue} onChange={(e) => setD({ ...d, nextDue: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={d.autopay} onChange={(e) => setD({ ...d, autopay: e.target.checked })} />Autopay</label>
          <label className="check"><input type="checkbox" checked={d.isSubscription} onChange={(e) => setD({ ...d, isSubscription: e.target.checked })} />Subscription</label>
          <button className="primary" onClick={add}>Add</button>
        </div>
      </Card>
      <Card title="Bills">
        {bills.length ? (
          <ul className="list">
            {bills.map((b) => {
              const days = daysBetween(today, b.nextDue);
              return (
                <li key={b.id}>
                  <div className="main">
                    <span className="title">{b.name}</span>
                    <span className="meta">
                      <span className={days < 0 ? 'tag warn' : days <= 3 ? 'soon' : ''}>{days < 0 ? `Overdue ${-days}d` : days === 0 ? 'Due today' : `Due ${b.nextDue.slice(5).replace('-', '/')}`}</span>
                      <span>{b.frequency}</span>
                      {b.autopay && <span className="tag">autopay</span>}
                      {b.isSubscription && <span className="tag warn">subscription</span>}
                    </span>
                    {b.isSubscription && (
                      <select aria-label={`Keep ${b.name}?`} value={b.audit ?? ''} onChange={(e) => patch(b.id, { audit: (e.target.value || undefined) as Bill['audit'] })}>
                        <option value="">Keep or cancel?</option><option value="keep">Keep</option><option value="review">Not sure</option><option value="cancel">Cancel it</option>
                      </select>
                    )}
                  </div>
                  <div className="end">
                    <Money c={b.amount} />
                    <span className="muted small"><Money c={monthlyCost(b.amount, b.frequency)} />/mo</span>
                    <div className="toolbar">
                      <button className="small" onClick={() => markPaid(b)}>Paid</button>
                      <button className="link small" aria-label={`Delete ${b.name}`} onClick={() => update((s) => ({ ...s, bills: s.bills.filter((x) => x.id !== b.id) }))}>✕</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No bills yet.</Empty>
        )}
        <p className="hint">"Paid" moves the bill to its next due date. Mark subscriptions Keep, Review or Cancel to run a subscription audit; the savings show up on the dashboard.</p>
      </Card>
    </div>
  );
}
