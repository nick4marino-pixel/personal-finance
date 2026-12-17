import { useState } from 'react';
import type { AccountKind, AppState, Owner } from '../lib/types';
import { emptyState } from '../lib/defaults';
import { sampleState } from '../lib/sample';
import { exportJson, importJson } from '../lib/store';
import { decryptBackup, encryptBackup, isEncryptedBackup, timeAgo } from '../lib/backup';
import { parseMoney, uid } from '../lib/money';
import { todayISO } from '../lib/dates';
import { Card, Empty, FileButton, Fold, MoneyInput } from './ui';
import { InstallHelp } from './InstallHelp';
import { SyncCard } from './SyncCard';
import type { SyncStatus } from '../lib/sync/useSync';

type Update = (fn: (s: AppState) => AppState) => void;
const kinds: AccountKind[] = ['checking', 'savings', 'credit', 'loan', 'investment', 'cash'];

export function Settings({ state, update, replace, sync }: { state: AppState; update: Update; replace: (s: AppState) => void; sync: { status: SyncStatus; syncNow: () => void; reload: () => Promise<unknown> } }) {
  const [a, setA] = useState({ name: '', kind: 'checking' as AccountKind, balance: '' });
  const [rule, setRule] = useState({ match: '', categoryId: state.categories[0]?.id ?? '' });
  const [cat, setCat] = useState({ name: '', group: 'Wants' });
  const [msg, setMsg] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (pass.length < 8) return setMsg('Use a backup passphrase of at least 8 characters.');
    setBusy(true);
    try {
      const file = await encryptBackup(exportJson(state), pass);
      const blob = new Blob([file], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `money-hub-backup-${todayISO()}.json`;
      link.click();
      URL.revokeObjectURL(url);
      update((s) => ({ ...s, meta: { ...s.meta, lastBackup: new Date().toISOString() } }));
      setMsg('Backup saved. Keep the passphrase somewhere safe; without it the backup can\'t be opened.');
    } finally {
      setBusy(false);
    }
  };
  const hasData = state.transactions.length > 0 || state.accounts.length > 0;
  const restore = async (f: File) => {
    if (hasData && !window.confirm('Opening this file replaces everything on this device. Continue?')) return;
    try {
      let text = await f.text();
      if (isEncryptedBackup(text)) {
        if (!pass) return setMsg('Type the backup passphrase first, then choose the file again.');
        setBusy(true);
        text = await decryptBackup(text, pass);
      }
      replace(importJson(text));
      setMsg('Opened. Your data is in Money Hub now. You can delete the file.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const groups = [...new Set(state.categories.map((c) => c.group))];

  return (
    <div className="stack">
      <Card title="Household">
        <p className="hint">Names show on tags like "Ours" or a name. They stay on your devices.</p>
        <div className="form-row">
          {(['a', 'b'] as const).map((k) => (
            <label key={k}>{k === 'a' ? 'Partner 1' : 'Partner 2'}<input value={state.settings.people[k]} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, people: { ...s.settings.people, [k]: e.target.value } }, categories: s.categories.map((c) => (c.id === `fun-${k}` ? { ...c, name: `Fun money (${e.target.value || (k === 'a' ? 'partner 1' : 'partner 2')})` } : c)) }))} /></label>
          ))}
        </div>
        <div className="form-row">
          <label>Fun money each, per month<MoneyInput label="Fun money each per month" value={state.settings.funMoney} onChange={(c) => update((s) => ({ ...s, settings: { ...s.settings, funMoney: c } }))} /></label>
        </div>
        <p className="hint">Each of you gets the same fun money to spend with no questions asked. Money Hub shows only how much is left, never the purchases.</p>
        <label className="form-row">
          <span className="muted small">When one of you pays for something shared from your own account</span>
          <select value={state.settings.split} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, split: e.target.value as AppState['settings']['split'] } }))}>
            <option value="off">Don't keep track</option>
            <option value="equal">Split it 50/50</option>
            <option value="income">Split it by take-home pay</option>
          </select>
        </label>
        <p className="hint">Monthly take-home pay for each of you. The budget uses these as one shared pot for months before paychecks come in.</p>
        <div className="form-row">
            {(['a', 'b'] as const).map((k) => (
              <label key={k}>{state.settings.people[k]}'s monthly take-home<MoneyInput label={`${state.settings.people[k]} take-home`} value={state.settings.incomes[k]} onChange={(c) => update((s) => ({ ...s, settings: { ...s.settings, incomes: { ...s.settings.incomes, [k]: c } } }))} /></label>
            ))}
        </div>
      </Card>
      <SyncCard state={state} status={sync.status} syncNow={sync.syncNow} reload={sync.reload} replace={replace} />
      <Card title="Accounts">
        {state.accounts.length ? (
          <ul className="list">
            {state.accounts.map((x) => (
              <li key={x.id}>
                <div className="main">
                  <span className="title">{x.name}</span>
                  <span className="meta">{x.kind}{['credit', 'loan'].includes(x.kind) ? ' · amount owed' : ''}</span>
                  <select aria-label={`Whose is ${x.name}?`} value={x.owner ?? 'ours'} onChange={(e) => update((s) => ({ ...s, accounts: s.accounts.map((y) => (y.id === x.id ? { ...y, owner: e.target.value as Owner } : y)) }))}>
                    <option value="ours">Ours (joint)</option>
                    <option value="a">{state.settings.people.a}'s</option>
                    <option value="b">{state.settings.people.b}'s</option>
                  </select>
                </div>
                <MoneyInput label={`${x.name} balance`} value={x.balance} onChange={(c) => update((s) => ({ ...s, accounts: s.accounts.map((y) => (y.id === x.id ? { ...y, balance: c } : y)) }))} />
                <button className="link" aria-label={`Delete ${x.name}`} onClick={() => update((s) => ({ ...s, accounts: s.accounts.filter((y) => y.id !== x.id) }))}>✕</button>
              </li>
            ))}
          </ul>
        ) : <Empty>No accounts yet. Add your checking account and credit card to start importing.</Empty>}
        <div className="form-row">
          <input placeholder="Nickname, e.g. Main checking" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} />
          <select value={a.kind} onChange={(e) => setA({ ...a, kind: e.target.value as AccountKind })}>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
          <input placeholder="Current balance" inputMode="decimal" value={a.balance} onChange={(e) => setA({ ...a, balance: e.target.value })} />
          <button onClick={() => {
            if (!a.name) return;
            update((s) => ({ ...s, accounts: [...s.accounts, { id: uid(), name: a.name, kind: a.kind, balance: parseMoney(a.balance) ?? 0 }] }));
            setA({ name: '', kind: 'checking', balance: '' });
          }}>Add account</button>
        </div>
        <p className="hint">Use nicknames only. Never type account or card numbers into this app.</p>
      </Card>

      <Fold title="Open, back up or reset" note={state.meta.lastBackup ? `Backed up ${timeAgo(state.meta.lastBackup)}` : "Not backed up yet"} open={!state.meta.lastBackup}>
        <p className="hint">Open a backup, or the Money Hub file made from your spreadsheet, to bring your data in. Your data is saved only on this device. Last backed up: <strong>{timeAgo(state.meta.lastBackup)}</strong>. Backups are encrypted with a passphrase you choose.</p>
        <div className="form-row">
          <label>Backup passphrase<input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
          <button className="primary" disabled={busy} onClick={download}>{busy ? 'Working…' : 'Save encrypted backup'}</button>
          <FileButton label="Open a Money Hub file" accept="application/json,.json" onFile={restore} />
        </div>
        <div className="form-row">
          <button onClick={() => { if (!hasData || window.confirm('Demo data replaces everything on this device. Continue?')) replace(sampleState()); }}>Load demo data</button>
          <button className="danger" onClick={() => { if (window.confirm('Erase everything in this browser? Download a backup first.')) replace(emptyState()); }}>Erase all data</button>
        </div>
        {msg && <p className="ok">{msg}</p>}
      </Fold>
      <Fold title="Look" note={state.settings.theme === 'system' ? 'Match device' : state.settings.theme === 'light' ? 'Light' : 'Dark'}>
        <div className="segmented" role="group" aria-label="Appearance">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} aria-pressed={state.settings.theme === t} onClick={() => update((s) => ({ ...s, settings: { ...s.settings, theme: t } }))}>
              {t === 'system' ? 'Match device' : t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </Fold>
      <InstallHelp />
      <Fold title="Auto-categorize rules" note={`${state.rules.length} rules`}>
        <p className="hint">When a payee contains these words, its spending gets that category automatically.</p>
        <ul className="list">
          {state.rules.map((r) => (
            <li key={r.id}>
              <div className="main">
                <span className="title">"{r.match}"</span>
                <span className="meta">→ {state.categories.find((c) => c.id === r.categoryId)?.name}</span>
              </div>
              <button className="link" aria-label={`Delete rule ${r.match}`} onClick={() => update((s) => ({ ...s, rules: s.rules.filter((x) => x.id !== r.id) }))}>✕</button>
            </li>
          ))}
        </ul>
        <div className="form-row">
          <input placeholder="Payee contains…" value={rule.match} onChange={(e) => setRule({ ...rule, match: e.target.value })} />
          <select value={rule.categoryId} onChange={(e) => setRule({ ...rule, categoryId: e.target.value })}>
            {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button onClick={() => {
            if (!rule.match.trim()) return;
            update((s) => ({
              ...s,
              rules: [...s.rules, { id: uid(), match: rule.match.trim().toLowerCase(), categoryId: rule.categoryId }],
              transactions: s.transactions.map((t) => (!t.categoryId && t.payee.toLowerCase().includes(rule.match.trim().toLowerCase()) ? { ...t, categoryId: rule.categoryId } : t)),
            }));
            setRule({ ...rule, match: '' });
          }}>Add rule</button>
        </div>
      </Fold>

      <Fold title="Categories" note={`${state.categories.length}`}>
        {groups.map((g) => (
          <p key={g}><strong>{g}:</strong> {state.categories.filter((c) => c.group === g).map((c) => c.name).join(', ')}</p>
        ))}
        <div className="form-row">
          <input placeholder="New category" value={cat.name} onChange={(e) => setCat({ ...cat, name: e.target.value })} />
          <select value={cat.group} onChange={(e) => setCat({ ...cat, group: e.target.value })}>{['Needs', 'Wants', 'Savings & Debt', 'Income', 'Transfers'].map((g) => <option key={g}>{g}</option>)}</select>
          <button onClick={() => {
            if (!cat.name) return;
            update((s) => ({ ...s, categories: [...s.categories, { id: uid(), name: cat.name, group: cat.group, isIncome: cat.group === 'Income' }] }));
            setCat({ ...cat, name: '' });
          }}>Add category</button>
        </div>
      </Fold>

    </div>
  );
}
