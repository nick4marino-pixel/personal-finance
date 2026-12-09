import { useEffect, useRef, useState } from 'react';
import type { AppState } from '../lib/types';
import { todayISO } from '../lib/dates';
import { formatCents, parseMoney, uid } from '../lib/money';
import { likelyAccount, quickPurchase, recentRepeats } from '../lib/quick';
import { CategoryChips } from './chips';

type Update = (fn: (s: AppState) => AppState) => void;

/** A sheet for adding one purchase fast: amount first, then one tap for the category. */
export function QuickAdd({ state, update, onClose, notify }: { state: AppState; update: Update; onClose: () => void; notify: (text: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [payee, setPayee] = useState('');
  const [accountId, setAccountId] = useState(likelyAccount(state) ?? '');
  const [date, setDate] = useState(todayISO());
  const repeats = recentRepeats(state, 3);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const cents = parseMoney(amount);
  const ready = cents !== null && cents !== 0 && !!categoryId && !!accountId;

  const save = () => {
    if (!ready) return;
    const t = quickPurchase({ id: uid(), date, accountId, amount: Math.abs(cents!), categoryId: categoryId!, payee }, state.categories);
    update((s) => ({ ...s, transactions: [...s.transactions, t] }));
    const cat = state.categories.find((c) => c.id === categoryId)?.name ?? '';
    notify(`Added ${formatCents(Math.abs(cents!))} for ${cat}.`);
    onClose();
  };

  if (!state.accounts.length) {
    return (
      <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="qa-title">
        <h2 id="qa-title">Add a purchase</h2>
        <p className="empty">Add an account in More → Settings first, so purchases have somewhere to go.</p>
        <button onClick={onClose}>Close</button>
      </dialog>
    );
  }

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="qa-title">
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="row-between">
          <h2 id="qa-title">Add a purchase</h2>
          <button type="button" className="link" onClick={onClose}>Cancel</button>
        </div>
        <label className="amount-big">
          <span className="sr-only">Amount</span>
          <span aria-hidden="true" className="dollar">$</span>
          <input autoFocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        {repeats.length > 0 && (
          <div className="repeats">
            <span className="muted small">Same as before</span>
            <div className="chips">
              {repeats.map((r) => (
                <button key={r.payee} type="button" className="chip" onClick={() => { setPayee(r.payee); setCategoryId(r.categoryId); if (!amount) setAmount((r.amount / 100).toFixed(2)); }}>
                  {r.payee}
                </button>
              ))}
            </div>
          </div>
        )}
        <CategoryChips state={state} value={categoryId} onPick={setCategoryId} transfers={false} everydayFirst />
        <input placeholder="What was it? (optional)" value={payee} onChange={(e) => setPayee(e.target.value)} aria-label="What was it?" />
        <div className="form-row">
          {state.accounts.length > 1 && (
            <label>Paid with<select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          )}
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} /></label>
        </div>
        <button type="submit" className="primary wide" disabled={!ready}>
          {ready ? `Add ${formatCents(Math.abs(cents!))}` : cents ? 'Pick a category' : 'Type an amount'}
        </button>
      </form>
    </dialog>
  );
}
