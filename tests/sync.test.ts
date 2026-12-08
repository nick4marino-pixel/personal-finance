import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/lib/defaults';
import { sampleState } from '../src/lib/sample';
import { applyRemote, collectChanges, emptySyncState, MemoryRemote, syncOnce, type SyncConfig } from '../src/lib/sync/engine';
import { fromRecords, toRecords } from '../src/lib/sync/records';
import { receive, tick } from '../src/lib/sync/hlc';
import { deriveKeys, generatePassphrase, newSecret, open, seal, unwrapSecret, wrapSecret } from '../src/lib/sync/crypto';
import type { AppState } from '../src/lib/types';

const hid = '00000000-0000-4000-8000-000000000001';
const secret = newSecret();
const cfg = (deviceId: string): SyncConfig => ({ householdId: hid, secret, url: 'mem', anonKey: 'mem', deviceId });

describe('hlc', () => {
  it('always moves forward, even if the clock goes back', () => {
    const a = tick(null, 'A', 1000);
    const b = tick(a, 'A', 500);
    expect(b > a).toBe(true);
    const c = receive(b, tick(null, 'B', 9_000), 'A', 600);
    expect(c > tick(null, 'B', 9_000)).toBe(true);
  });
});

describe('records', () => {
  it('round-trips the whole plan but keeps theme and last backup on the device', () => {
    const s = sampleState('2026-12-20');
    s.settings.theme = 'dark';
    s.meta.lastBackup = '2026-12-01T00:00:00Z';
    const other = { ...emptyState(), settings: { ...emptyState().settings, theme: 'light' as const } };
    const back = fromRecords(toRecords(s), other);
    expect(back.transactions).toEqual(s.transactions);
    expect(back.budget).toEqual(s.budget);
    expect(back.settings.theme).toBe('light');
    expect(back.settings.leftoverGoalId).toBe(s.settings.leftoverGoalId);
    expect(back.meta.lastBackup).toBeUndefined();
  });
});

describe('crypto', () => {
  it('encrypts records so the server sees nothing readable, and detects tampering', async () => {
    const k = await deriveKeys(secret, hid);
    const sealed = await seal(k, hid, 'abc', 'Groceries $84.12');
    expect(sealed.ciphertext).not.toContain('Groceries');
    expect(await open(k, hid, 'abc', sealed)).toBe('Groceries $84.12');
    await expect(open(k, hid, 'other-id', sealed)).rejects.toThrow();
  });
  it('locks the household key with a passphrase', async () => {
    const pass = generatePassphrase();
    expect(pass.split('-')).toHaveLength(6);
    const w = await wrapSecret(secret, pass, 1000);
    expect(await unwrapSecret(w, pass)).toBe(secret);
    await expect(unwrapSecret(w, 'wrong words')).rejects.toThrow(/passphrase/);
  });
  it('gives both devices the same access token', async () => {
    expect((await deriveKeys(secret, hid)).token).toBe((await deriveKeys(secret, hid)).token);
  });
});

describe('sync between two phones', () => {
  async function pair() {
    const server = new MemoryRemote();
    let a: AppState = sampleState('2026-12-20');
    let sa = emptySyncState();
    let b: AppState = emptyState();
    let sb = emptySyncState(true);
    const run = async (who: 'A' | 'B', now: number) => {
      if (who === 'A') ({ state: a, sync: sa } = await syncOnce(a, sa, cfg('A'), server, now));
      else ({ state: b, sync: sb } = await syncOnce(b, sb, cfg('B'), server, now));
    };
    await run('A', 1_000);
    await run('B', 2_000);
    return { server, run, get a() { return a; }, set a(v) { a = v; }, get b() { return b; }, set b(v) { b = v; } };
  }

  it('copies the whole plan to a new phone', async () => {
    const p = await pair();
    expect(p.b.transactions).toEqual(p.a.transactions);
    expect(p.b.goals).toEqual(p.a.goals);
    expect(p.b.budget).toEqual(p.a.budget);
    expect(p.b.settings.leftoverGoalId).toBe(p.a.settings.leftoverGoalId);
    expect(p.b.categories).toEqual(p.a.categories);
  });

  it('merges edits to different things made offline on both phones', async () => {
    const p = await pair();
    p.a = { ...p.a, bills: p.a.bills.map((x) => (x.id === 'b1' ? { ...x, amount: 1500_00 } : x)) };
    p.b = { ...p.b, goals: p.b.goals.map((g) => (g.id === 'g1' ? { ...g, saved: 7000_00 } : g)) };
    await p.run('A', 3_000);
    await p.run('B', 4_000);
    await p.run('A', 5_000);
    for (const s of [p.a, p.b]) {
      expect(s.bills.find((x) => x.id === 'b1')!.amount).toBe(1500_00);
      expect(s.goals.find((g) => g.id === 'g1')!.saved).toBe(7000_00);
    }
  });

  it('the later edit wins when both change the same thing', async () => {
    const p = await pair();
    p.a = { ...p.a, goals: p.a.goals.map((g) => (g.id === 'g1' ? { ...g, saved: 1_00 } : g)) };
    p.b = { ...p.b, goals: p.b.goals.map((g) => (g.id === 'g1' ? { ...g, saved: 2_00 } : g)) };
    await p.run('A', 10_000); // A's edit stamped at 10s
    await p.run('B', 20_000); // B's edit stamped at 20s: newer
    await p.run('A', 30_000);
    expect(p.a.goals.find((g) => g.id === 'g1')!.saved).toBe(2_00);
    expect(p.b.goals.find((g) => g.id === 'g1')!.saved).toBe(2_00);
  });

  it('deletes travel too, and do not come back', async () => {
    const p = await pair();
    p.b = { ...p.b, transactions: p.b.transactions.slice(1) };
    const gone = p.a.transactions[0].id;
    await p.run('B', 3_000);
    await p.run('A', 4_000);
    await p.run('B', 5_000);
    expect(p.a.transactions.some((t) => t.id === gone)).toBe(false);
    expect(p.b.transactions.some((t) => t.id === gone)).toBe(false);
  });

  it('sends nothing when nothing changed', async () => {
    const p = await pair();
    const before = p.server.seq;
    await p.run('A', 6_000);
    await p.run('B', 7_000);
    expect(p.server.seq).toBe(before);
  });

  it('leaves records edited during a sync alone', () => {
    const s = sampleState('2026-12-20');
    const { sync } = collectChanges(s, emptySyncState(), 'A', 1000);
    const incoming = [{ key: 'goal:g1', hlc: tick(null, 'B', 99_000), data: JSON.stringify({ ...s.goals[0], saved: 1 }) }];
    const r = applyRemote(s, sync, incoming, 'A', new Set(['goal:g1']));
    expect(r.changed).toBe(false);
  });
});

describe('stability', () => {
  it('does not bounce settings back and forth when key order differs between devices', async () => {
    const server = new MemoryRemote();
    let a = sampleState('2026-12-20');
    const { people, split, incomes, funMoney } = a.settings;
    a.settings = { funMoney, incomes, split, people, leftoverGoalId: 'g1', theme: 'dark', strategy: 'snowball', extraDebtPayment: 5 };
    let sa = emptySyncState();
    let b = emptyState();
    let sb = emptySyncState(true);
    ({ state: a, sync: sa } = await syncOnce(a, sa, cfg('A'), server, 1000));
    ({ state: b, sync: sb } = await syncOnce(b, sb, cfg('B'), server, 2000));
    ({ state: a, sync: sa } = await syncOnce(a, sa, cfg('A'), server, 3000));
    const seq = server.seq;
    for (let i = 0; i < 3; i++) {
      ({ state: b, sync: sb } = await syncOnce(b, sb, cfg('B'), server, 4000 + i));
      ({ state: a, sync: sa } = await syncOnce(a, sa, cfg('A'), server, 5000 + i));
    }
    expect(server.seq).toBe(seq);
    expect(b.settings.strategy).toBe('snowball');
    expect(b.settings.theme).toBe('system');
  });
});

describe('plans sync', () => {
  it('each plan is its own record and comes back the same', () => {
    const s = sampleState('2026-12-08');
    s.plans = { figures: { rate: 6.5 }, nudges: { payday: null, weekly: { g1: 25_00 }, raise: null } };
    const m = toRecords(s);
    expect(m.has('plan:figures')).toBe(true);
    expect(m.has('plan:nudges')).toBe(true);
    expect(fromRecords(m, { ...s, plans: {} }).plans).toEqual(s.plans);
  });
});
