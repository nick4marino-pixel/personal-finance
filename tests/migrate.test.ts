import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { migrate } from '../src/lib/migrate';
import { summarizeMonth } from '../src/lib/budget';

// Never edit tests/fixtures/saved-v*.json: they are data saved by older versions.
const v1 = JSON.parse(readFileSync(new URL('./fixtures/saved-v1.json', import.meta.url), 'utf8'));

describe('migrate', () => {
  it('opens data saved by v1 without losing anything', () => {
    const s = migrate(v1, '2026-12-08');
    expect(s.version).toBe(4);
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
    expect(migrate(null).version).toBe(4);
    expect(migrate('nope').transactions).toEqual([]);
    expect(migrate({ version: 1 }).categories.length).toBeGreaterThan(5);
  });
});

const v2 = JSON.parse(readFileSync(new URL('./fixtures/saved-v2.json', import.meta.url), 'utf8'));

describe('migrate v2', () => {
  it('opens data saved by v2 and adds the household settings', () => {
    const s = migrate(v2, '2026-12-20');
    expect(s.version).toBe(4);
    expect(s.transactions).toEqual(v2.transactions);
    expect(s.goals).toEqual(v2.goals);
    expect(s.meta.lastBackup).toBe('2026-12-01T10:00:00.000Z');
    expect(s.settings.leftoverGoalId).toBe(v2.settings.leftoverGoalId);
    expect(s.settings.split).toBe('off');
    expect(s.settings.people.a).toBe('Partner 1');
    expect(s.settlements).toEqual([]);
    expect(s.categories.filter((c) => c.group === 'Fun money')).toHaveLength(2);
  });
});

const v3 = JSON.parse(readFileSync(new URL('./fixtures/saved-v3.json', import.meta.url), 'utf8'));

describe('migrate v3', () => {
  it('opens data saved by v3 and adds empty plans', () => {
    const s = migrate(v3, '2026-12-20');
    expect(s.version).toBe(4);
    expect(s.plans).toEqual({});
    const { version: _v, ...rest } = v3;
    const { version: _v2, plans: _p, ...after } = s;
    expect(after).toEqual(rest);
  });
});
