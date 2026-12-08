import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { migrate } from '../src/lib/migrate';
import { summarizeMonth } from '../src/lib/budget';

// Never edit tests/fixtures/saved-v*.json: they are data saved by older versions.
const v1 = JSON.parse(readFileSync(new URL('./fixtures/saved-v1.json', import.meta.url), 'utf8'));

describe('migrate', () => {
  it('opens data saved by v1 without losing anything', () => {
    const s = migrate(v1, '2026-12-08');
    expect(s.version).toBe(2);
    expect(s.transactions).toHaveLength(2);
    expect(s.transactions[1].importHash).toBe('chk|2026-11-03|-8412|demo grocer');
    expect(s.budget['2026-11'].groceries).toBe(28000);
    expect(s.settings.extraDebtPayment).toBe(10000);
    expect(s.settings.theme).toBe('system');
    expect(s.settings.leftoverGoalId).toBe('g1');
    expect(s.goals[0].createdAt).toBe('2026-12-08');
    expect(s.categories.find((c) => c.id === 'groceries')!.flexible).toBe(true);
    expect(s.categories.find((c) => c.id === 'rent')!.flexible).toBe(false);
    expect(summarizeMonth(s, '2026-11').income).toBe(215000);
  });
  it('leaves current data alone', () => {
    const once = migrate(v1, '2026-12-08');
    once.settings.theme = 'dark';
    expect(migrate(JSON.parse(JSON.stringify(once)), '2027-01-01')).toEqual(once);
  });
  it('survives junk', () => {
    expect(migrate(null).version).toBe(2);
    expect(migrate('nope').transactions).toEqual([]);
    expect(migrate({ version: 1 }).categories.length).toBeGreaterThan(5);
  });
});
