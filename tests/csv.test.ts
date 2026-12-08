import { describe, expect, it } from 'vitest';
import { guessColumns, normalizeDate, parseCsv, rowsToTransactions } from '../src/lib/csv';

const checking = `Date,Description,Amount
12/01/2026,DISTRICT PAYROLL,"2,150.00"
12/03/2026,GIANT 6012,-84.12
12/03/2026,GIANT 6012,-84.12
bad,row,
`;
const card = `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2026-12-02,2026-12-03,0000,NETFLIX.COM,Entertainment,15.49,
2026-12-05,2026-12-06,0000,PAYMENT THANK YOU,Payment,,200.00
`;
const rules = [{ id: 'r', match: 'giant', categoryId: 'groceries' }];

describe('csv import', () => {
  it('normalizes US and ISO dates', () => {
    expect(normalizeDate('1/5/26')).toBe('2026-01-05');
    expect(normalizeDate('2026-12-03')).toBe('2026-12-03');
    expect(normalizeDate('nope')).toBeNull();
  });
  it('imports a single-amount checking export, applies rules, skips bad rows', () => {
    const p = parseCsv(checking);
    const map = guessColumns(p.headers);
    expect(map).toEqual({ date: 'Date', payee: 'Description', amount: 'Amount' });
    const r = rowsToTransactions(p.rows, map, 'chk', rules, []);
    expect(r.added.map((t) => t.amount)).toEqual([215000, -8412]);
    expect(r.added[1].categoryId).toBe('groceries');
    expect(r.duplicates).toBe(1);
    expect(r.skipped).toBe(1);
  });
  it('imports a debit/credit card export with correct signs', () => {
    const p = parseCsv(card);
    const map = guessColumns(p.headers);
    expect(map.date).toBe('Transaction Date');
    expect(map.debit).toBe('Debit');
    const r = rowsToTransactions(p.rows, map, 'cc', [], []);
    expect(r.added.map((t) => [t.payee, t.amount])).toEqual([['NETFLIX.COM', -1549], ['PAYMENT THANK YOU', 20000]]);
  });
  it('skips transactions already imported', () => {
    const p = parseCsv(checking);
    const map = guessColumns(p.headers);
    const first = rowsToTransactions(p.rows, map, 'chk', [], []);
    const again = rowsToTransactions(p.rows, map, 'chk', [], first.added);
    expect(again.added).toHaveLength(0);
    expect(again.duplicates).toBe(3);
  });
});
