import { useState } from 'react';
import type { AppState, Bill, Frequency } from '../lib/types';
import { advance, daysBetween, todayISO } from '../lib/dates';
import { monthlyCost } from '../lib/insights';
import { parseMoney, uid } from '../lib/money';
import { Card, Empty, Fold, Money, Stat } from './ui';
import { LOAN_REMINDERS, hasReminder, reminderBill } from '../lib/reminders';
import { payBills } from '../lib/quick';

type Update = (fn: (s: AppState) => AppState) => void;
const freqs: Frequency[] = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'];

export function Bills({ state, update }: { state: AppState; update: Update }) {
  const today = todayISO();
  const blank = { name: '', amount: '', frequency: 'monthly' as Frequency, nextDue: today, autopay: false, isSubscription: false };
  const [d, setD] = useState(blank);
  const [remDue, setRemDue] = useState(today);
  const people = [state.settings.people.a, state.settings.people.b];
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const payPicked = () => {
    const ids = picked.filter((id) => state.bills.some((b) => b.id === id));
    update((s) => ({ ...s, bills: payBills(s.bills, ids) }));
    setPicked([]);
  };

  const add = () => {
    const amount = parseMoney(d.amount);
    if (!d.name || amount === null) return;
    const bill: Bill = { id: uid(), name: d.name, amount: Math.abs(amount), frequency: d.frequency, nextDue: d.nextDue, categoryId: d.isSubscription ? 'subscriptions' : null, autopay: d.autopay, isSubscription: d.isSubscription };
    update((s) => ({ ...s, bills: [...s.bills, bill] }));
    setD(blank);
  };
  const patch = (id: string, p: Partial<Bill>) => update((s) => ({ ...s, bills: s.bills.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
  const markPaid = (b: Bill) => (b.once ? update((s) => ({ ...s, bills: s.bills.filter((x) => x.id !== b.id) })) : patch(b.id, { nextDue: advance(b.nextDue, b.frequency) }));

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
        <Stat label="Saved a year by cancelling" value={<Money c={cancelYearly} />} tone={cancelYearly ? 'pos' : undefined} />
      </div>
      <Card title="Bills">
        {bills.length ? (
          <ul className="list">
            {bills.map((b) => {
              const days = daysBetween(today, b.nextDue);
              return (
                <li key={b.id} className={`pickable ${picked.includes(b.id) ? 'picked' : ''}`}>
                  <label className="pick">
                    <input type="checkbox" checked={picked.includes(b.id)} onChange={() => toggle(b.id)} aria-label={`Pick ${b.name}`} />
                  </label>
                  <div className="main">
                    {b.url ? <a className="title" href={b.url} target="_blank" rel="noopener noreferrer">{b.name}</a> : <span className="title">{b.name}</span>}
                    <span className="meta">
                      <span className={days < 0 ? 'tag warn' : days <= 3 ? 'soon' : ''}>{days < 0 ? `Overdue ${-days}d` : days === 0 ? 'Due today' : `Due ${b.nextDue.slice(5).replace('-', '/')}`}</span>
                      <span>{b.frequency}</span>
                      {b.autopay && <span className="tag">autopay</span>}
                      {b.reminder && <span className="tag">to-do</span>}
                      {b.isSubscription && <span className="tag warn">subscription</span>}
                    </span>
                    {b.isSubscription && (
                      <select aria-label={`Keep ${b.name}?`} value={b.audit ?? ''} onChange={(e) => patch(b.id, { audit: (e.target.value || undefined) as Bill['audit'] })}>
                        <option value="">Keep or cancel?</option><option value="keep">Keep</option><option value="review">Not sure</option><option value="cancel">Cancel it</option>
                      </select>
                    )}
                  </div>
                  <div className="end">
                    {!b.reminder && <Money c={b.amount} />}
                    {!b.reminder && <span className="muted small"><Money c={monthlyCost(b.amount, b.frequency)} />/mo</span>}
                    <div className="toolbar">
                      <button className="small" onClick={() => markPaid(b)}>{b.reminder ? 'Done' : 'Paid'}</button>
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
        <p className="hint">Tick several bills to mark them paid at once. "Paid" or "Done" moves a bill to its next due date. Choose keep or cancel for each subscription, and Home shows what cancelling would save.</p>
      </Card>
      {picked.length > 0 && (
        <div className="paybar" role="region" aria-label="Picked bills">
          <span>{picked.length} picked · <Money c={state.bills.filter((b) => picked.includes(b.id) && !b.reminder).reduce((a, b) => a + b.amount, 0)} /></span>
          <button className="link small" onClick={() => setPicked([])}>Clear</button>
          <button className="primary" onClick={payPicked}>Mark {picked.length} paid</button>
        </div>
      )}
      <Fold title="Add a bill or subscription" open={!state.bills.length}>
        <div className="form-row">
          <input placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <input placeholder="Amount" inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} />
          <select value={d.frequency} onChange={(e) => setD({ ...d, frequency: e.target.value as Frequency })}>{freqs.map((f) => <option key={f}>{f}</option>)}</select>
          <label>Next due<input type="date" value={d.nextDue} onChange={(e) => setD({ ...d, nextDue: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={d.autopay} onChange={(e) => setD({ ...d, autopay: e.target.checked })} />Autopay</label>
          <label className="check"><input type="checkbox" checked={d.isSubscription} onChange={(e) => setD({ ...d, isSubscription: e.target.checked })} />Subscription</label>
          <button className="primary" onClick={add}>Add</button>
        </div>
      </Fold>
      <Fold title="Student loan reminders" note="PSLF">
        <p className="hint">For PSLF, these two yearly forms matter most. Add each with its due date from your servicer or studentaid.gov, and it shows on Home when it's close.</p>
        <label className="form-row"><span className="muted small">Due on</span><input type="date" value={remDue} onChange={(e) => setRemDue(e.target.value)} /></label>
        <ul className="list">
          {LOAN_REMINDERS.map((p) => (
            <li key={p.key}>
              <div className="main">
                <a className="title" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a>
                <span className="note">{p.note}</span>
                <div className="toolbar">
                  {people.map((who) => {
                    const name = `${p.name} (${who})`;
                    return hasReminder(state, name) ? (
                      <span key={who} className="tag good">✓ {who}</span>
                    ) : (
                      <button key={who} className="small" onClick={() => update((s) => ({ ...s, bills: [...s.bills, reminderBill(p, who, remDue, uid())] }))}>Add for {who}</button>
                    );
                  })}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}
