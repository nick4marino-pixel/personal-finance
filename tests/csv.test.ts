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

describe('faster review', () => {
  it('turns messy bank payees into short names', async () => {
    const { payeeKey } = await import('../src/lib/csv');
    expect(payeeKey('GIANT 6012')).toBe('giant');
    expect(payeeKey("SQ *JOE'S PIZZA 4412 PHILADELPHIA PA")).toBe("joe's pizza");
    expect(payeeKey('POS WAWA #1234')).toBe('wawa');
    expect(payeeKey('TST* SMOKEY JOES')).toBe('smokey joes');
    expect(payeeKey('12345')).toBe('12345');
  });
  it('groups uncategorized purchases and sorts a whole group with one choice', async () => {
    const { groupUncategorized, sortPayee } = await import('../src/lib/csv');
    const tx = [
      { id: '1', date: '2026-12-01', accountId: 'a', payee: 'WAWA #11', amount: -5_00, categoryId: null },
      { id: '2', date: '2026-12-02', accountId: 'a', payee: 'POS WAWA #22', amount: -7_00, categoryId: null },
      { id: '3', date: '2026-12-02', accountId: 'a', payee: 'Target 0099', amount: -30_00, categoryId: null },
      { id: '4', date: '2026-12-03', accountId: 'a', payee: 'WAWA #33', amount: -2_00, categoryId: 'dining' },
    ];
    const groups = groupUncategorized(tx);
    expect(groups.map((g) => [g.key, g.count, g.total])).toEqual([['wawa', 2, -12_00], ['target', 1, -30_00]]);
    const out = sortPayee(tx, [], 'wawa', 'transport', () => 'r1');
    expect(out.transactions.map((t) => t.categoryId)).toEqual(['transport', 'transport', null, 'dining']);
    expect(out.rules).toEqual([{ id: 'r1', match: 'wawa', categoryId: 'transport' }]);
    // An existing rule for the same payee is updated, not duplicated.
    expect(sortPayee(tx, out.rules, 'wawa', 'groceries', () => 'r2').rules).toEqual([{ id: 'r1', match: 'wawa', categoryId: 'groceries' }]);
  });
});
