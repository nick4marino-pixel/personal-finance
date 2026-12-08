import { useMemo, useState } from 'react';
import type { AppState, Owner, Transaction } from '../lib/types';
import { isFun, ownerOf } from '../lib/household';
import { monthOf, todayISO } from '../lib/dates';
import { parseMoney, uid } from '../lib/money';
import { categorize, guessColumns, parseCsv, rowsToTransactions, type ColumnMap, type ParsedCsv } from '../lib/csv';
import { Card, Empty, Money } from './ui';

const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

type Update = (fn: (s: AppState) => AppState) => void;

function CategorySelect({ state, value, onChange }: { state: AppState; value: string | null; onChange: (v: string | null) => void }) {
  const groups = [...new Set(state.categories.map((c) => c.group))];
  return (
    <select aria-label="Category" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={value ? '' : 'uncat'}>
      <option value="">⚠ Pick a category</option>
      {groups.map((g) => (
        <optgroup key={g} label={g}>
          {state.categories.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function Importer({ state, update }: { state: AppState; update: Update }) {
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [msg, setMsg] = useState('');

  const onFile = async (f: File) => {
    const parsed = parseCsv(await f.text());
    setCsv(parsed);
    setMap(guessColumns(parsed.headers));
    setMsg('');
  };

  const preview = useMemo(() => (csv && map && accountId ? rowsToTransactions(csv.rows, map, accountId, state.rules, state.transactions) : null), [csv, map, accountId, state.rules, state.transactions]);

  const commit = () => {
    if (!preview) return;
    update((s) => ({ ...s, transactions: [...s.transactions, ...preview.added] }));
    setMsg(`Imported ${preview.added.length}. Skipped ${preview.duplicates} duplicates and ${preview.skipped} unreadable rows.`);
    setCsv(null);
    setMap(null);
  };

  if (!state.accounts.length) return <Card title="Import a bank or card CSV"><Empty>Add an account on the Settings tab first.</Empty></Card>;

  const col = (key: keyof ColumnMap, label: string) => (
    <label>
      {label}
      <select value={(map?.[key] as string) ?? ''} onChange={(e) => setMap({ ...map!, [key]: e.target.value || undefined })}>
        <option value="">(none)</option>
        {csv!.headers.map((h) => <option key={h}>{h}</option>)}
      </select>
    </label>
  );

  return (
    <Card title="Import a bank or card CSV">
      <p className="hint">Download a CSV from your bank's or card's website (usually under Statements or Activity, then Export or Download). The file is read in your browser and never uploaded anywhere. Re-importing an overlapping date range is safe because duplicates are skipped.</p>
      <div className="form-row">
        <label>Account<select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{state.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></label>
      </div>
      {csv && map && (
        <>
          <div className="form-row">
            {col('date', 'Date column')}
            {col('payee', 'Description column')}
            {col('amount', 'Amount column')}
            {col('debit', 'or Debit column')}
            {col('credit', 'and Credit column')}
            {map.amount && !map.debit && (
              <label className="check"><input type="checkbox" checked={!!map.invert} onChange={(e) => setMap({ ...map, invert: e.target.checked })} />Charges show as positive (flip signs)</label>
            )}
          </div>
          {preview && (
            <>
              <p>{preview.added.length} new, {preview.duplicates} duplicates, {preview.skipped} unreadable. {preview.added.filter((t) => t.categoryId).length} auto-categorized by your rules.</p>
              <ul className="list">
                {preview.added.slice(0, 6).map((t) => (
                  <li key={t.id}><div className="main"><span className="title">{t.payee}</span><span className="meta">{shortDate(t.date)}</span></div><Money c={t.amount} signed /></li>
                ))}
              </ul>
              <p className="hint">Money out should show with a minus sign. If purchases show as money in, tick "flip signs".</p>
              <button className="primary" disabled={!preview.added.length} onClick={commit}>Import {preview.added.length} transactions</button>
            </>
          )}
        </>
      )}
      {msg && <p className="ok">{msg}</p>}
    </Card>
  );
}

export function Transactions({ state, update, month }: { state: AppState; update: Update; month: string }) {
  const [filter, setFilter] = useState('');
  const [onlyUncat, setOnlyUncat] = useState(false);
  const [draft, setDraft] = useState({ date: todayISO(), payee: '', amount: '', categoryId: null as string | null });

  const monthTx = state.transactions.filter((t) => monthOf(t.date) === month);
  // Fun money purchases are private: only totals are shown.
  const fun = monthTx.filter((t) => isFun(t.categoryId, state));
  const funTotal = { a: 0, b: 0, n: fun.length };
  for (const t of fun) funTotal[t.categoryId === 'fun-a' ? 'a' : 'b'] -= t.amount;
  const rows = monthTx
    .filter((t) => !isFun(t.categoryId, state))
    .filter((t) => !onlyUncat || !t.categoryId)
    .filter((t) => !filter || t.payee.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));

  const setCat = (t: Transaction, categoryId: string | null, makeRule: boolean) =>
    update((s) => {
      let rules = s.rules;
      let txns = s.transactions.map((x) => (x.id === t.id ? { ...x, categoryId } : x));
      if (makeRule && categoryId) {
        const match = t.payee.toLowerCase().replace(/[#*]?\d{3,}.*$/, '').trim();
        if (match && !rules.some((r) => r.match === match)) rules = [...rules, { id: uid(), match, categoryId }];
        txns = txns.map((x) => (!x.categoryId && categorize(x.payee, rules) ? { ...x, categoryId: categorize(x.payee, rules) } : x));
      }
      return { ...s, rules, transactions: txns };
    });

  const addManual = () => {
    const amount = parseMoney(draft.amount);
    if (!draft.payee || amount === null || !state.accounts[0]) return;
    update((s) => ({ ...s, transactions: [...s.transactions, { id: uid(), date: draft.date, payee: draft.payee, amount: -Math.abs(amount), categoryId: draft.categoryId ?? categorize(draft.payee, s.rules), accountId: s.accounts[0].id }] }));
    setDraft({ ...draft, payee: '', amount: '' });
  };

  const acct = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? '';

  return (
    <div className="stack">
      <Importer state={state} update={update} />
      <Card title="Add a cash purchase">
        <div className="form-row">
          <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} aria-label="Date" />
          <input placeholder="Payee" value={draft.payee} onChange={(e) => setDraft({ ...draft, payee: e.target.value })} />
          <input placeholder="Amount" inputMode="decimal" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
          <CategorySelect state={state} value={draft.categoryId} onChange={(v) => setDraft({ ...draft, categoryId: v })} />
          <button onClick={addManual}>Add</button>
        </div>
      </Card>
      <Card title={`This month (${rows.length})`} action={
        <div className="form-row">
          <input placeholder="Search payee" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <label className="check"><input type="checkbox" checked={onlyUncat} onChange={(e) => setOnlyUncat(e.target.checked)} />Needs a category</label>
        </div>
      }>
        {rows.length ? (
          <ul className="list">
            {rows.map((t) => (
              <li key={t.id}>
                <div className="main">
                  <span className="title">{t.payee}</span>
                  <span className="meta">
                    {shortDate(t.date)} · {acct(t.accountId)}
                    <select className="owner" aria-label={`Whose is ${t.payee}?`} value={ownerOf(t, state.accounts)} onChange={(e) => update((s) => ({ ...s, transactions: s.transactions.map((x) => (x.id === t.id ? { ...x, owner: e.target.value as Owner } : x)) }))}>
                      <option value="ours">Ours</option>
                      <option value="a">{state.settings.people.a}</option>
                      <option value="b">{state.settings.people.b}</option>
                    </select>
                  </span>
                  <CategorySelect state={state} value={t.categoryId} onChange={(v) => setCat(t, v, !t.categoryId)} />
                </div>
                <div className="end">
                  <Money c={t.amount} signed />
                  <button className="link small" aria-label={`Delete ${t.payee}`} onClick={() => update((s) => ({ ...s, transactions: s.transactions.filter((x) => x.id !== t.id) }))}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No transactions this month. Import a CSV above.</Empty>
        )}
        {funTotal.n > 0 && (
          <p className="muted">Fun money: {funTotal.n} purchase{funTotal.n === 1 ? '' : 's'} hidden · {state.settings.people.a} <Money c={funTotal.a} />, {state.settings.people.b} <Money c={funTotal.b} /></p>
        )}
        <p className="hint">Categorizing an uncategorized transaction also creates a rule, so the same payee is categorized automatically next time.</p>
      </Card>
    </div>
  );
}
