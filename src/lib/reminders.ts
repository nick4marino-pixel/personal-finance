import type { AppState, Bill, Frequency } from './types';

export interface ReminderPreset {
  key: string;
  name: string;
  note: string;
  url: string;
  frequency: Frequency;
  once?: boolean;
}

/** Student loan paperwork that keeps PSLF on track. */
export const LOAN_REMINDERS: ReminderPreset[] = [
  {
    key: 'pslf-cert',
    name: 'PSLF employment certification',
    note: 'Certify your job on the PSLF Help Tool each year so your qualifying payments are counted. Your district signs it.',
    url: 'https://studentaid.gov/pslf/',
    frequency: 'yearly',
  },
  {
    key: 'idr-recert',
    name: 'Income-driven plan recertification',
    note: 'Recertify your income and family size before your servicer\'s deadline, or the payment can jump. Also do it after marriage, a baby or a change in how you file taxes.',
    url: 'https://studentaid.gov/idr/',
    frequency: 'yearly',
  },
];

/** A reminder for one person, e.g. "PSLF employment certification (Alex)". */
export function reminderBill(p: ReminderPreset, who: string | null, due: string, id: string): Bill {
  return {
    id,
    name: who ? `${p.name} (${who})` : p.name,
    amount: 0,
    frequency: p.frequency,
    nextDue: due,
    categoryId: null,
    autopay: false,
    isSubscription: false,
    reminder: true,
    note: p.note,
    url: p.url,
    ...(p.once ? { once: true } : {}),
  };
}

export const hasReminder = (state: Pick<AppState, 'bills'>, name: string) => state.bills.some((b) => b.name === name);
