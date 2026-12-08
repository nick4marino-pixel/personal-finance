import type { AppState, Category } from './types';

const cat = (id: string, name: string, group: string, isIncome = false, flexible = false): Category => ({ id, name, group, isIncome, flexible });

/** Default "everyday spending" categories for the weekly number. */
export const FLEXIBLE_IDS = ['groceries', 'transport', 'classroom', 'dining', 'shopping', 'fun', 'gifts', 'health'];

export const TRANSFER_GROUP = 'Transfers';
export const FUN_GROUP = 'Fun money';

export const defaultCategories: Category[] = [
  cat('income', 'Paycheck', 'Income', true),
  cat('income-other', 'Other income', 'Income', true),
  cat('rent', 'Rent / mortgage', 'Needs'),
  cat('utilities', 'Utilities', 'Needs'),
  cat('phone', 'Phone & internet', 'Needs'),
  cat('groceries', 'Groceries', 'Needs'),
  cat('transport', 'Gas & transit', 'Needs'),
  cat('car', 'Car insurance & upkeep', 'Needs'),
  cat('health', 'Health', 'Needs'),
  cat('classroom', 'Classroom supplies', 'Needs'),
  cat('dining', 'Dining out', 'Wants'),
  cat('shopping', 'Shopping', 'Wants'),
  cat('subscriptions', 'Subscriptions', 'Wants'),
  cat('fun', 'Entertainment', 'Wants'),
  cat('gifts', 'Gifts', 'Wants'),
  cat('student-loans', 'Student loans', 'Savings & Debt'),
  cat('debt', 'Other debt payments', 'Savings & Debt'),
  cat('emergency', 'Emergency fund', 'Savings & Debt'),
  cat('wedding', 'Wedding fund', 'Savings & Debt'),
  cat('retirement', 'Retirement (403b/IRA)', 'Savings & Debt'),
  // Moving money between your own accounts is neither income nor spending.
  cat('transfer', 'Transfers & card payments', 'Transfers'),
  cat('fun-a', 'Fun money (partner 1)', 'Fun money'),
  cat('fun-b', 'Fun money (partner 2)', 'Fun money'),
];

for (const c of defaultCategories) c.flexible = FLEXIBLE_IDS.includes(c.id);

export const emptyState = (): AppState => ({
  version: 4,
  accounts: [],
  categories: defaultCategories,
  transactions: [],
  budget: {},
  bills: [],
  debts: [],
  goals: [],
  rules: [
    { id: 'r1', match: 'payroll', categoryId: 'income' },
    { id: 'r2', match: 'netflix', categoryId: 'subscriptions' },
    { id: 'r3', match: 'spotify', categoryId: 'subscriptions' },
    { id: 'r4', match: 'giant', categoryId: 'groceries' },
    { id: 'r5', match: 'acme', categoryId: 'groceries' },
    { id: 'r6', match: 'wawa', categoryId: 'transport' },
    { id: 'r7', match: 'septa', categoryId: 'transport' },
    { id: 'r8', match: 'payment thank you', categoryId: 'transfer' },
    { id: 'r9', match: 'online transfer', categoryId: 'transfer' },
  ],
  settlements: [],
  plans: {},
  settings: { extraDebtPayment: 0, strategy: 'avalanche', theme: 'system', leftoverGoalId: null, people: { a: 'Partner 1', b: 'Partner 2' }, split: 'off', incomes: { a: 0, b: 0 }, funMoney: 0 },
  meta: {},
});
