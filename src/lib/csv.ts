import Papa from 'papaparse';
import type { ColumnMap, Rule, Transaction } from './types';
import { parseMoney } from './money';
import { hash } from './sync/records';

export type { ColumnMap };

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsv(text: string): ParsedCsv {
  const res = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  return { headers: res.meta.fields ?? [], rows: res.data };
}

const find = (headers: string[], ...patterns: RegExp[]) =>
  headers.find((h) => patterns.some((p) => p.test(h)));

/** Guess column roles from common bank/card export headers. */
/** Use the columns remembered for this account if this file has them; otherwise guess. */
export function columnsFor(headers: string[], saved?: ColumnMap): ColumnMap {
  if (saved) {
    const cols = [saved.date, saved.payee, saved.amount, saved.debit, saved.credit].filter(Boolean) as string[];
    if (cols.every((c) => headers.includes(c))) return saved;
  }
  return guessColumns(headers);
}

export function guessColumns(headers: string[]): ColumnMap {
  const date = find(headers, /^(transaction|posted|post)?\s*date$/i, /date/i) ?? headers[0] ?? '';
  const payee = find(headers, /^description$/i, /payee|merchant|description|name|memo/i) ?? headers[1] ?? '';
  const debit = find(headers, /^debit/i, /withdrawal/i);
  const credit = find(headers, /^credit/i, /deposit/i);
  const amount = find(headers, /^amount$/i, /amount/i);
  if (debit && credit) return { date, payee, debit, credit };
  return { date, payee, amount };
}

export function normalizeDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  }
  return null;
}

export const hashTxn = (accountId: string, date: string, amount: number, payee: string) =>
  `${accountId}|${date}|${amount}|${payee.trim().toLowerCase().replace(/\s+/g, ' ')}`;

export function categorize(payee: string, rules: Rule[]): string | null {
  const p = payee.toLowerCase();
  const hit = rules.find((r) => r.match && p.includes(r.match.toLowerCase()));
  return hit ? hit.categoryId : null;
}

export interface ImportResult {
  added: Transaction[];
  duplicates: number;
  skipped: number;
}

/** Turn CSV rows into transactions, skipping invalid rows and anything already imported. */
export function rowsToTransactions(
  rows: Record<string, string>[],
  map: ColumnMap,
  accountId: string,
  rules: Rule[],
  existing: Transaction[],
): ImportResult {
  const seen = new Set(existing.map((t) => t.importHash ?? hashTxn(t.accountId, t.date, t.amount, t.payee)));
  const added: Transaction[] = [];
  let duplicates = 0;
  let skipped = 0;
  for (const row of rows) {
    const date = normalizeDate(row[map.date] ?? '');
    const payee = (row[map.payee] ?? '').trim();
    let amount: number | null;
    if (map.debit || map.credit) {
      const d = parseMoney(map.debit ? row[map.debit] : '') ?? 0;
      const c = parseMoney(map.credit ? row[map.credit] : '') ?? 0;
      amount = c - Math.abs(d);
      if (!d && !c) amount = null;
    } else {
      amount = parseMoney(map.amount ? row[map.amount] : '');
      if (amount !== null && map.invert) amount = -amount;
    }
    if (!date || amount === null || !payee) {
      skipped++;
      continue;
    }
    const importHash = hashTxn(accountId, date, amount, payee);
    if (seen.has(importHash)) {
      duplicates++;
      continue;
    }
    seen.add(importHash);
    // Same statement row → same ID on every device, so imports on both phones merge instead of doubling.
    added.push({ id: `imp-${hash(importHash)}`, date, accountId, payee, amount, categoryId: categorize(payee, rules), importHash });
  }
  return { added, duplicates, skipped };
}

/**
 * A short, stable name for a payee so the same store groups together and makes a good rule:
 * "SQ *JOE'S PIZZA 4412 PHILADELPHIA" -> "joe's pizza", "GIANT 6012" -> "giant".
 */
export function payeeKey(payee: string): string {
  let p = payee.toLowerCase().trim();
  p = p.replace(/^(pos|debit card purchase|debit purchase|purchase|checkcard \d+|recurring payment|ach debit|dbt crd \d+)\s+/, '');
  p = p.replace(/^(sq|tst|sp|pp|paypal|py)\s?\*\s?/, '');
  p = p.replace(/\s*#\s*\d+.*$/, '').replace(/\*?\d{3,}.*$/, '').replace(/\s+/g, ' ').trim();
  return p || payee.toLowerCase().trim();
}

export interface PayeeGroup {
  key: string;
  example: string;
  count: number;
  total: number; // cents, signed sum
}

/** Uncategorized transactions grouped by payee, biggest groups first, to sort many at once. */
export function groupUncategorized(txns: Transaction[]): PayeeGroup[] {
  const m = new Map<string, PayeeGroup>();
  for (const t of txns) {
    if (t.categoryId) continue;
    const key = payeeKey(t.payee);
    const g = m.get(key) ?? { key, example: t.payee, count: 0, total: 0 };
    g.count++;
    g.total += t.amount;
    m.set(key, g);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.total - b.total);
}

/**
 * Put every uncategorized transaction from this payee in a category, and remember it as a rule
 * so next week's import sorts it automatically.
 */
export function sortPayee(txns: Transaction[], rules: Rule[], key: string, categoryId: string, newId: () => string): { transactions: Transaction[]; rules: Rule[] } {
  const hasRule = rules.some((r) => r.match.toLowerCase() === key);
  return {
    rules: hasRule ? rules.map((r) => (r.match.toLowerCase() === key ? { ...r, categoryId } : r)) : [...rules, { id: newId(), match: key, categoryId }],
    transactions: txns.map((t) => (!t.categoryId && payeeKey(t.payee) === key ? { ...t, categoryId } : t)),
  };
}
