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

type Tab = 'Check-in' | 'Home' | 'Budget' | 'Spending' | 'Bills' | 'More' | 'Goals' | 'Debts' | 'Settings' | 'House plan' | 'Kids plan' | 'Taxes & loans';
const mainTabs: { id: Tab; icon: ComponentType }[] = [
  { id: 'Home', icon: IconHome },
  { id: 'Budget', icon: IconBudget },
  { id: 'Spending', icon: IconSpending },
  { id: 'Bills', icon: IconBills },
  { id: 'More', icon: IconMore },
];
const moreTabs: { id: Tab; note: string }[] = [
  { id: 'Goals', note: 'House, kids, emergency fund' },
  { id: 'House plan', note: 'Monthly cost, cash to buy, Philly taxes' },
  { id: 'Kids plan', note: 'Birth costs, time off, childcare, reminders' },
  { id: 'Debts', note: 'Payoff plan and student loans' },
  { id: 'Taxes & loans', note: 'File jointly or separately for PSLF' },
  { id: 'Settings', note: 'Accounts, rules, look, backup' },
];
const isMore = (t: Tab) => t === 'More' || moreTabs.some((m) => m.id === t);

export default function App() {
  const [state, update, replace] = useAppState();
  const [tab, setTab] = useState<Tab>('Home');
  const [month, setMonth] = useState(monthOf(todayISO()));
  const sync = useSync(state, update);
  const [pairing, setPairing] = useState(readPairingFromHash);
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
            <p>Everything you enter stays on this device. Nothing is sent to a server.</p>
            <ol>
              <li>In <strong>More → Settings</strong>, add your accounts by nickname, like "Checking" and "Credit card".</li>
              <li>In <strong>Spending</strong>, import a CSV from your bank and card.</li>
              <li>In <strong>Budget</strong>, give every dollar of income a job.</li>
              <li>Add <strong>Bills</strong> and <strong>Goals</strong>. Home then shows what's left to spend this week.</li>
            </ol>
            <div className="form-row">
              <button className="primary" onClick={() => setTab('Settings')}>Add my accounts</button>
              <button onClick={() => replace(sampleState())}>Try it with demo data</button>
            </div>
          </section>
        ) : (
          <>
            {tab === 'Home' && <Dashboard state={state} go={setTab} update={update} />}
            {tab === 'Check-in' && <CheckIn state={state} update={update} go={setTab} />}
            {tab === 'Budget' && <Budget state={state} update={update} month={month} />}
            {tab === 'Spending' && <Transactions state={state} update={update} month={month} />}
            {tab === 'Bills' && <Bills state={state} update={update} />}
            {tab === 'More' && (
              <section className="card menu">
                {moreTabs.map((m) => (
                  <button key={m.id} onClick={() => setTab(m.id)}>
                    <span><strong>{m.id}</strong><br /><span className="muted small">{m.note}</span></span>
                    <IconChevron />
                  </button>
                ))}
              </section>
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
      <UpdatePrompt />
    </div>
  );
}
