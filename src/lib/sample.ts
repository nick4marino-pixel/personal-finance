// Made-up demo data so the app can be explored before importing real statements.
// Nothing here reflects any real account.
import type { AppState, Transaction } from './types';
import { emptyState } from './defaults';
import { LOAN_REMINDERS, reminderBill } from './reminders';
import { monthOf, shiftMonth, todayISO } from './dates';

export function sampleState(today = todayISO()): AppState {
  const s = emptyState();
  const thisMonth = monthOf(today);
  s.accounts = [
    { id: 'chk', name: 'Checking (demo)', kind: 'checking', balance: 2_450_00 },
    { id: 'sav', name: 'Savings (demo)', kind: 'savings', balance: 3_100_00 },
    { id: 'cc', name: 'Credit card (demo)', kind: 'credit', balance: 1_280_00, owner: 'a' },
  ];
  s.settings.people = { a: 'Alex (demo)', b: 'Sam (demo)' };
  s.settings.split = 'equal';
  s.settings.funMoney = 75_00;
  s.categories = s.categories.map((c) => (c.id === 'fun-a' ? { ...c, name: 'Fun money (Alex)' } : c.id === 'fun-b' ? { ...c, name: 'Fun money (Sam)' } : c));
  const tx: Transaction[] = [];
  let n = 0;
  const add = (date: string, payee: string, amount: number, categoryId: string | null, accountId = 'chk') =>
    tx.push({ id: `demo-${n++}`, date, payee, amount, categoryId, accountId });
  for (let i = 2; i >= 0; i--) {
    const mo = shiftMonth(thisMonth, -i);
    add(`${mo}-01`, 'District payroll', 2_150_00, 'income');
    add(`${mo}-15`, 'District payroll', 2_150_00, 'income');
    add(`${mo}-01`, 'Rent', -1_450_00, 'rent');
    add(`${mo}-05`, 'PECO', -(95_00 + i * 7_00), 'utilities');
    add(`${mo}-06`, 'Phone & internet', -110_00, 'phone');
    add(`${mo}-03`, 'Giant', -142_37, 'groceries', 'cc');
    add(`${mo}-12`, 'Acme', -98_10, 'groceries', 'cc');
    add(`${mo}-08`, 'Wawa', -45_20, 'transport', 'cc');
    add(`${mo}-10`, 'Netflix', -15_49, 'subscriptions', 'cc');
    add(`${mo}-10`, 'Spotify', -11_99, 'subscriptions', 'cc');
    add(`${mo}-14`, 'Streaming add-on', -9_99, 'subscriptions', 'cc');
    add(`${mo}-18`, 'Dinner out', -(68_00 + i * 15_00), 'dining', 'cc');
    add(`${mo}-20`, 'Amazon', -(54_00 + i * 20_00), 'shopping', 'cc');
    add(`${mo}-22`, 'Student loan servicer', -210_00, 'student-loans');
    add(`${mo}-25`, 'Transfer to savings', -200_00, 'emergency');
    add(`${mo}-26`, 'Card payment', -450_00, 'transfer');
    add(`${mo}-26`, 'Payment thank you', 450_00, 'transfer', 'cc');
    s.budget[mo] = {
      rent: 1_450_00, utilities: 110_00, phone: 110_00, groceries: 280_00, transport: 80_00,
      subscriptions: 40_00, dining: 80_00, shopping: 75_00, 'student-loans': 210_00, emergency: 300_00, wedding: 250_00,
    };
  }
  add(`${thisMonth}-02`, 'SQ *CORNER COFFEE 4410', -5_25, null, 'cc');
  add(`${thisMonth}-07`, 'SQ *CORNER COFFEE 4410', -6_75, null, 'cc');
  add(`${thisMonth}-06`, 'POS HARDWARE STORE #12', -23_40, null);
  add(`${thisMonth}-04`, 'Record store', -22_00, 'fun-a', 'cc');
  add(`${thisMonth}-05`, 'Climbing gym', -18_00, 'fun-b');
  s.transactions = tx.filter((t) => t.date <= today);
  const next = (day: number) => {
    const d = `${thisMonth}-${String(day).padStart(2, '0')}`;
    return d >= today ? d : `${shiftMonth(thisMonth, 1)}-${String(day).padStart(2, '0')}`;
  };
  s.bills = [
    { id: 'b1', name: 'Rent', amount: 1_450_00, frequency: 'monthly', nextDue: next(1), categoryId: 'rent', autopay: false, isSubscription: false },
    { id: 'b2', name: 'Electric', amount: 105_00, frequency: 'monthly', nextDue: next(5), categoryId: 'utilities', autopay: true, isSubscription: false },
    { id: 'b3', name: 'Phone & internet', amount: 110_00, frequency: 'monthly', nextDue: next(6), categoryId: 'phone', autopay: true, isSubscription: false },
    { id: 'b4', name: 'Netflix', amount: 15_49, frequency: 'monthly', nextDue: next(10), categoryId: 'subscriptions', autopay: true, isSubscription: true },
    { id: 'b5', name: 'Spotify', amount: 11_99, frequency: 'monthly', nextDue: next(10), categoryId: 'subscriptions', autopay: true, isSubscription: true },
    { id: 'b6', name: 'Streaming add-on', amount: 9_99, frequency: 'monthly', nextDue: next(14), categoryId: 'subscriptions', autopay: true, isSubscription: true, audit: 'review' },
    { id: 'b7', name: 'Car insurance', amount: 640_00, frequency: 'yearly', nextDue: `${shiftMonth(thisMonth, 2)}-15`, categoryId: 'car', autopay: false, isSubscription: false },
  ];
  s.bills.push(reminderBill(LOAN_REMINDERS[0], 'Sam (demo)', next(18), 'b8'));
  s.debts = [
    { id: 'd1', name: 'Credit card (demo)', balance: 1_280_00, apr: 24.99, minPayment: 40_00 },
    { id: 'd2', name: 'Private student loan (demo)', balance: 8_400_00, apr: 7.5, minPayment: 120_00 },
    { id: 'd3', name: 'Federal student loans (demo)', balance: 32_000_00, apr: 5.5, minPayment: 210_00, forgivenessTrack: true, note: 'PSLF: keep making qualifying payments; do not prepay.' },
  ];
  s.goals = [
    { id: 'g1', name: 'House down payment (demo)', target: 40_000_00, saved: 6_500_00, targetDate: '2029-06-01', createdAt: shiftMonth(thisMonth, -6) + '-01' },
    { id: 'g2', name: 'Emergency fund (demo)', target: 9_000_00, saved: 3_100_00, targetDate: '2027-12-01', createdAt: shiftMonth(thisMonth, -3) + '-01' },
    { id: 'g3', name: 'Baby fund (demo)', target: 5_000_00, saved: 400_00 },
  ];
  s.settings.leftoverGoalId = 'g1';
  s.plans.house = { price: 300_000_00, downPct: 5, loan: 'conventional', place: 'philly', hoa: 0, grossIncome: 128_000_00, otherDebts: 40_00, studentBalance: 40_400_00, studentPayment: 0, householdSize: 2, creditOk: true, propertyType: 'house', firstTime: true, goalId: 'g1' };
  s.plans.kids = { careCost: 0, leave: { a: { paidDays: 30, unpaidWeeks: 6, dailyPay: 310_00 }, b: { paidDays: 10, unpaidWeeks: 0, dailyPay: 290_00 } }, sameEmployer: false };
  s.plans.filing = { agi: { a: 64_000_00, b: 61_000_00 }, loans: { a: 32_000_00, b: 8_400_00 }, standard: { a: 340_00, b: 95_00 }, dependents: 0, plan: 'rap', extraTax: 0 };
  s.plans.nudges = { payday: { frequency: 'biweekly', next: today }, weekly: { g1: 150_00, g2: 50_00 }, raise: { goalId: 'g3', extraWeekly: 25_00 } };
  s.settings.extraDebtPayment = 100_00;
  return s;
}
