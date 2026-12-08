import { useState } from 'react';
import { useAppState } from './lib/store';
import { monthLabel, monthOf, shiftMonth, todayISO } from './lib/dates';
import { sampleState } from './lib/sample';
import { Dashboard } from './views/Dashboard';
import { Budget } from './views/Budget';
import { Transactions } from './views/Transactions';
import { Bills } from './views/Bills';
import { Debts } from './views/Debts';
import { Goals } from './views/Goals';
import { Settings } from './views/Settings';

const tabs = ['Dashboard', 'Budget', 'Transactions', 'Bills', 'Debts', 'Goals', 'Settings'] as const;
type Tab = (typeof tabs)[number];

export default function App() {
  const [state, update, replace] = useAppState();
  const [tab, setTab] = useState<Tab>('Dashboard');
  const [month, setMonth] = useState(monthOf(todayISO()));
  if (!state) return <div className="app loading" aria-busy="true">Opening Money Hub…</div>;
  const isEmpty = !state.accounts.length && !state.transactions.length && !state.bills.length;
  const hasMonth = tab === 'Dashboard' || tab === 'Budget' || tab === 'Transactions';

  return (
    <div className="app">
      <header className="top">
        <h1>Money Hub</h1>
        <nav>
          {tabs.map((t) => (
            <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </nav>
        {hasMonth && (
          <div className="month">
            <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
            <span>{monthLabel(month)}</span>
            <button aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
          </div>
        )}
      </header>
      <main>
        {isEmpty && tab === 'Dashboard' ? (
          <section className="card welcome">
            <h2>Welcome to your money hub</h2>
            <p>Everything you enter stays in this browser on this computer. Nothing is sent to a server.</p>
            <ol>
              <li>On <strong>Settings</strong>, add your accounts by nickname (for example "Checking" and "Credit card").</li>
              <li>On <strong>Transactions</strong>, import a CSV export from your bank and card.</li>
              <li>On <strong>Budget</strong>, give every dollar of income a job.</li>
              <li>Add <strong>Bills</strong>, <strong>Debts</strong> and <strong>Goals</strong>, then check the dashboard for ways to save.</li>
            </ol>
            <div className="form-row">
              <button className="primary" onClick={() => setTab('Settings')}>Start with my accounts</button>
              <button onClick={() => replace(sampleState())}>Explore with demo data</button>
            </div>
          </section>
        ) : (
          <>
            {tab === 'Dashboard' && <Dashboard state={state} month={month} />}
            {tab === 'Budget' && <Budget state={state} update={update} month={month} />}
            {tab === 'Transactions' && <Transactions state={state} update={update} month={month} />}
            {tab === 'Bills' && <Bills state={state} update={update} />}
            {tab === 'Debts' && <Debts state={state} update={update} />}
            {tab === 'Goals' && <Goals state={state} update={update} />}
            {tab === 'Settings' && <Settings state={state} update={update} replace={replace} />}
          </>
        )}
      </main>
    </div>
  );
}
