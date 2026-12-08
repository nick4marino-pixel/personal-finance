// All money values are integer cents to avoid floating-point drift.
export type Cents = number;

export type AccountKind = 'checking' | 'savings' | 'credit' | 'loan' | 'investment' | 'cash';

/** Whose: one partner ('a' or 'b') or both ('ours'). */
export type Owner = 'a' | 'b' | 'ours';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Whose account it is. Joint accounts are 'ours'. Missing = 'ours'. */
  owner?: Owner;
  /** Current balance. Positive for assets, positive "owed" amount for credit/loan accounts. */
  balance: Cents;
  /** Which CSV columns this account's bank uses, remembered after the first import. */
  csvMap?: ColumnMap;
}

export interface ColumnMap {
  date: string;
  payee: string;
  /** Either a single signed amount column... */
  amount?: string;
  /** ...or separate debit/credit columns (common for credit card exports). */
  debit?: string;
  credit?: string;
  /** Flip the sign of a single amount column (some cards export charges as positive). */
  invert?: boolean;
}

export interface Category {
  id: string;
  name: string;
  group: string; // e.g. "Needs", "Wants", "Savings & Debt", "Income"
  isIncome?: boolean;
  /** Everyday spending that counts toward "left to spend this week" (groceries, gas, dining...). */
  flexible?: boolean;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  accountId: string;
  payee: string;
  /** Negative = money out, positive = money in. */
  amount: Cents;
  categoryId: string | null;
  note?: string;
  importHash?: string;
  /** Whose spending this is. Missing = the account owner's. */
  owner?: Owner;
}

/** Monthly budget: month ("YYYY-MM") -> categoryId -> assigned cents. */
export type BudgetPlan = Record<string, Record<string, Cents>>;

export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';

export interface Bill {
  id: string;
  name: string;
  amount: Cents;
  frequency: Frequency;
  nextDue: string; // YYYY-MM-DD
  categoryId: string | null;
  autopay: boolean;
  isSubscription: boolean;
  /** Set to "keep" / "cancel" / "review" during a subscription audit. */
  audit?: 'keep' | 'cancel' | 'review';
}

export interface Debt {
  id: string;
  name: string;
  balance: Cents;
  apr: number; // percent, e.g. 6.8
  minPayment: Cents;
  /** Federal loans on a forgiveness track (e.g. PSLF) are excluded from extra-payment plans by default. */
  forgivenessTrack?: boolean;
  note?: string;
}

export interface Goal {
  id: string;
  name: string;
  target: Cents;
  saved: Cents;
  targetDate?: string; // YYYY-MM-DD
  /** When the goal was set up; used to judge "on track". */
  createdAt?: string; // YYYY-MM-DD
}

export interface Rule {
  id: string;
  /** Case-insensitive substring matched against the payee. */
  match: string;
  categoryId: string;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  extraDebtPayment: Cents;
  strategy: 'avalanche' | 'snowball';
  theme: Theme;
  /** Goal that this week's leftover spending money goes to. */
  leftoverGoalId: string | null;
  /** The two partners' display names (stored only on your devices). */
  people: { a: string; b: string };
  /** How shared costs are split when one person pays: off, 50/50, or by take-home pay. */
  split: 'off' | 'equal' | 'income';
  /** Monthly take-home pay per person, for an income split. */
  incomes: { a: Cents; b: Cents };
  /** Equal fun money each per month. Spent from the "Fun money" categories; shown as totals only. */
  funMoney: Cents;
}

/** Money one partner paid the other to even up shared costs. */
export interface Settlement {
  id: string;
  date: string;
  from: 'a' | 'b';
  amount: Cents;
}

export const CURRENT_VERSION = 3;

export interface AppState {
  version: 3;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budget: BudgetPlan;
  bills: Bill[];
  debts: Debt[];
  goals: Goal[];
  rules: Rule[];
  settlements: Settlement[];
  settings: Settings;
  meta: Meta;
}

/** Household notes that sync between phones (except lastBackup, which is per device). */
export interface Meta {
  lastBackup?: string;
  /** Day (YYYY-MM-DD) the weekly check-in was last finished, on either phone. */
  lastCheckIn?: string;
  /** Week start (Monday) -> what happened to that week's leftover. goalId null = rolled over. */
  leftovers?: Record<string, { goalId: string | null; amount: Cents }>;
}
