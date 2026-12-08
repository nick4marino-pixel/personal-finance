import type { Frequency } from './types';

export const todayISO = (d = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const monthOf = (iso: string): string => iso.slice(0, 7);

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Add months, clamping to the last day of the target month (Jan 31 + 1 month = Feb 28/29). */
function addMonthsClamped(date: Date, months: number, anchorDay: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(anchorDay, lastDay));
  return target;
}

export function advance(iso: string, freq: Frequency, anchorDay?: number): string {
  const d = parseISO(iso);
  const anchor = anchorDay ?? d.getDate();
  switch (freq) {
    case 'weekly':
      d.setDate(d.getDate() + 7);
      return todayISO(d);
    case 'biweekly':
      d.setDate(d.getDate() + 14);
      return todayISO(d);
    case 'monthly':
      return todayISO(addMonthsClamped(d, 1, anchor));
    case 'quarterly':
      return todayISO(addMonthsClamped(d, 3, anchor));
    case 'yearly':
      return todayISO(addMonthsClamped(d, 12, anchor));
  }
}

/** Every due date of a recurring item between from and to (inclusive). */
export function occurrences(nextDue: string, freq: Frequency, from: string, to: string): string[] {
  const out: string[] = [];
  const anchor = parseISO(nextDue).getDate();
  let cur = nextDue;
  let guard = 0;
  while (cur < from && guard++ < 1000) cur = advance(cur, freq, anchor);
  while (cur <= to && guard++ < 2000) {
    out.push(cur);
    cur = advance(cur, freq, anchor);
  }
  return out;
}

export const daysBetween = (a: string, b: string): number =>
  Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);

/** Monthly-equivalent multiplier for a frequency. */
export const perMonth: Record<Frequency, number> = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
};
