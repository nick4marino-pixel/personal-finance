// All money values are integer cents to avoid floating-point drift.
export type Cents = number;

export type AccountKind = 'checking' | 'savings' | 'credit' | 'loan' | 'investment' | 'cash';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Current balance. Positive for assets, positive "owed" amount for credit/loan accounts. */
  balance: Cents;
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
}

export const CURRENT_VERSION = 2;

export interface AppState {
  version: 2;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budget: BudgetPlan;
  bills: Bill[];
  debts: Debt[];
  goals: Goal[];
  rules: Rule[];
  settings: Settings;
  meta: { lastBackup?: string };
}
