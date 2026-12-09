import { useEffect, useState, type ComponentType } from 'react';
import { useAppState } from './lib/store';
import { monthLabel, monthOf, shiftMonth, todayISO } from './lib/dates';
import { sampleState } from './lib/sample';
import { applyTheme } from './lib/theme';
import { Dashboard } from './views/Dashboard';
import { Budget } from './views/Budget';
import { Transactions } from './views/Transactions';
import { Bills } from './views/Bills';
import { Debts } from './views/Debts';
import { Goals } from './views/Goals';
import { Settings } from './views/Settings';
import { CheckIn } from './views/CheckIn';
import { House } from './views/House';
import { Kids } from './views/Kids';
import { Filing } from './views/Filing';
import { IconBills, IconBudget, IconChevron, IconHome, IconMore, IconSpending } from './views/icons';
import { UpdatePrompt } from './views/UpdatePrompt';
import { useSync } from './lib/sync/useSync';
import { joinHousehold, readPairingFromHash } from './lib/sync/pairing';
import { timeAgo } from './lib/backup';
import { importJson } from './lib/store';
import { decryptBackup, isEncryptedBackup } from './lib/backup';
import { FileButton } from './views/ui';

type Tab = 'Check-in' | 'Home' | 'Budget' | 'Spending' | 'Bills' | 'More' | 'Goals' | 'Debts' | 'Settings' | 'House plan' | 'Kids plan' | 'Taxes & loans';
const mainTabs: { id: Tab; icon: ComponentType }[] = [
  { id: 'Home', icon: IconHome },
  { id: 'Budget', icon: IconBudget },
  { id: 'Spending', icon: IconSpending },
  { id: 'Bills', icon: IconBills },
  { id: 'More', icon: IconMore },
];
const moreTabs: { id: Tab; note: string; group: string }[] = [
  { id: 'Goals', note: 'House, kids, emergency fund', group: 'Saving' },
  { id: 'Debts', note: 'Payoff plan and student loans', group: 'Saving' },
  { id: 'House plan', note: 'Monthly cost, cash to buy, help buying', group: 'Plan ahead' },
  { id: 'Kids plan', note: 'Birth costs, time off, childcare', group: 'Plan ahead' },
  { id: 'Taxes & loans', note: 'File jointly or separately for PSLF', group: 'Plan ahead' },
  { id: 'Settings', note: 'Accounts, sync, backup, look', group: 'Set up' },
];
const isMore = (t: Tab) => t === 'More' || moreTabs.some((m) => m.id === t);

export default function App() {
  const [state, update, replace] = useAppState();
  const [tab, setTab] = useState<Tab>('Home');
  const [month, setMonth] = useState(monthOf(todayISO()));
  const sync = useSync(state, update);
  const [pairing, setPairing] = useState(readPairingFromHash);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 8000);
    return () => clearTimeout(t);
  }, [notice]);
  const clearHash = () => {
    history.replaceState(null, '', location.pathname + location.search);
    setPairing(null);
  };
  const theme = state?.settings.theme ?? 'system';
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  if (!state) return <div className="app loading" aria-busy="true">Opening Money Hub…</div>;
  if (pairing) {
    return (
      <div className="app">
        <section className="card welcome">
          <h2>Join your household on this device?</h2>
          <p>This device will get your shared Money Hub plan and stay in sync with your other phone.</p>
          {(state.transactions.length > 0 || state.accounts.length > 0) && (
            <p className="err">This device already has data. Joining replaces it with the household plan. If you need it, cancel and save a backup first.</p>
          )}
          <div className="form-row">
            <button className="primary" onClick={async () => { await joinHousehold(pairing, replace); clearHash(); await sync.reload(); sync.syncNow(); setTab('Home'); }}>Join household</button>
            <button onClick={clearHash}>Cancel</button>
          </div>
        </section>
      </div>
    );
  }
  const isEmpty = !state.accounts.length && !state.transactions.length && !state.bills.length;
  const hasMonth = tab === 'Budget' || tab === 'Spending';
  const title = tab === 'Home' ? 'Money Hub' : tab === 'Check-in' ? 'Weekly check-in' : tab;

  return (
    <div className="app">
      <header className="top">
        <h1>{title}</h1>
        {tab === 'Home' && sync.status.config && (
          <span className={`muted small ${sync.status.error ? 'err' : ''}`} title={sync.status.error ?? undefined}>
            {sync.status.syncing ? 'Syncing…' : sync.status.error ? 'Not synced' : `Synced ${timeAgo(sync.status.lastSynced)}`}
          </span>
        )}
        {hasMonth && (
          <div className="month">
            <button className="link" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
            <span>{monthLabel(month)}</span>
            <button className="link" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
          </div>
        )}
      </header>
      <nav className="tabbar" aria-label="Sections">
        {mainTabs.map(({ id, icon: Icon }) => (
          <button key={id} aria-current={(id === 'More' ? isMore(tab) : tab === id) ? 'page' : undefined} onClick={() => setTab(id)}>
            <Icon />
            <span>{id}</span>
          </button>
        ))}
      </nav>
      <main>
        {isEmpty && tab === 'Home' ? (
          <section className="card welcome">
            <h2>Welcome to Money Hub</h2>
            <p>Everything you enter stays on this device. Nothing is sent anywhere unless you turn on sync.</p>
            <p><strong>Have a Money Hub file?</strong> Open it to bring in your accounts, bills, goals and spending in one step.</p>
            <div className="form-row">
              <FileButton primary label="Open my Money Hub file" accept="application/json,.json" onFile={async (f) => {
                try {
                  let text = await f.text();
                  if (isEncryptedBackup(text)) {
                    const pass = window.prompt('This backup is locked. Type its passphrase:');
                    if (!pass) return;
                    text = await decryptBackup(text, pass);
                  }
                  replace(importJson(text));
                  setNotice('Your data is in. You can delete the file now.');
                } catch (e) {
                  setNotice((e as Error).message);
                }
              }} />
            </div>
            <p><strong>Starting fresh?</strong></p>
            <ol>
              <li>Add your accounts by nickname, like "Checking" and "Credit card".</li>
              <li>In <strong>Spending</strong>, import a CSV from your bank and card.</li>
              <li>In <strong>Budget</strong>, give every dollar of income a job.</li>
              <li>Add <strong>Bills</strong> and <strong>Goals</strong>. Home then shows what's left to spend this week.</li>
            </ol>
            <div className="form-row">
              <button onClick={() => setTab('Settings')}>Add my accounts</button>
              <button className="link" onClick={() => replace(sampleState())}>Try it with demo data</button>
            </div>
          </section>
        ) : (
          <>
            {tab === 'Home' && <Dashboard state={state} go={setTab} update={update} notify={setNotice} />}
            {tab === 'Check-in' && <CheckIn state={state} update={update} go={setTab} />}
            {tab === 'Budget' && <Budget state={state} update={update} month={month} />}
            {tab === 'Spending' && <Transactions state={state} update={update} month={month} notify={setNotice} />}
            {tab === 'Bills' && <Bills state={state} update={update} />}
            {tab === 'More' && (
              <div className="stack">
                {[...new Set(moreTabs.map((m) => m.group))].map((g) => (
                  <section key={g} className="card menu" aria-label={g}>
                    <h2 className="menu-head">{g}</h2>
                    {moreTabs.filter((m) => m.group === g).map((m) => (
                      <button key={m.id} onClick={() => setTab(m.id)}>
                        <span><strong>{m.id}</strong><br /><span className="muted small">{m.note}</span></span>
                        <IconChevron />
                      </button>
                    ))}
                  </section>
                ))}
              </div>
            )}
            {tab === 'Debts' && <Debts state={state} update={update} />}
            {tab === 'Goals' && <Goals state={state} update={update} />}
            {tab === 'House plan' && <House state={state} update={update} />}
            {tab === 'Kids plan' && <Kids state={state} update={update} />}
            {tab === 'Taxes & loans' && <Filing state={state} update={update} />}
            {tab === 'Settings' && <Settings state={state} update={update} replace={replace} sync={sync} />}
          </>
        )}
      </main>
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button className="link small" onClick={() => setNotice('')}>OK</button>
        </div>
      )}
      <UpdatePrompt />
    </div>
  );
}
