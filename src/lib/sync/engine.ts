import type { AppState } from '../types';
import { fromRecords, hash, toRecords } from './records';
import { receive, tick } from './hlc';
import { deriveKeys, open, opaqueId, seal, type HouseholdKeys } from './crypto';

/** What a device remembers about sync. Stored only on the device. */
export interface SyncConfig {
  householdId: string;
  secret: string; // household secret (base64url)
  url: string; // Supabase project URL
  anonKey: string; // public anon/publishable key
  deviceId: string;
}
export interface SyncState {
  cursor: number; // last server sequence number seen
  clock: string | null; // latest HLC seen or made
  /** Per record: last HLC and content hash this device knows about. */
  known: Record<string, { hlc: string; hash: string | null }>;
  lastSynced?: string;
  /** A device that just joined takes the household's plan as it is, instead of sending its own. */
  adopt?: boolean;
}
export const emptySyncState = (adopt = false): SyncState => ({ cursor: 0, clock: null, known: {}, adopt });

export interface Change { key: string; hlc: string; data: string | null }
export interface WireRecord { id: string; hlc: string; nonce: string; ciphertext: string; seq?: number }

/** The server, as the engine sees it. Implemented for Supabase and in memory for tests. */
export interface Remote {
  push(records: WireRecord[]): Promise<void>;
  pull(since: number): Promise<WireRecord[]>;
}

/** Find local edits since the last sync and stamp each with a new HLC. Deletes become tombstones. */
export function collectChanges(state: AppState, sync: SyncState, deviceId: string, now = Date.now()): { changes: Change[]; sync: SyncState } {
  const recs = toRecords(state);
  const known = { ...sync.known };
  let clock = sync.clock;
  const changes: Change[] = [];
  for (const [key, json] of recs) {
    const h = hash(json);
    if (known[key]?.hash === h) continue;
    clock = tick(clock, deviceId, now);
    known[key] = { hlc: clock, hash: h };
    changes.push({ key, hlc: clock, data: json });
  }
  for (const [key, k] of Object.entries(known)) {
    if (k.hash !== null && !recs.has(key)) {
      clock = tick(clock, deviceId, now);
      known[key] = { hlc: clock, hash: null };
      changes.push({ key, hlc: clock, data: null });
    }
  }
  return { changes, sync: { ...sync, clock, known } };
}

/**
 * Apply changes from the other device. Last edit wins, by HLC.
 * `inFlight`: keys edited locally since the sync started; those are left alone (they will go out next round).
 */
export function applyRemote(state: AppState, sync: SyncState, incoming: Change[], deviceId: string, inFlight = new Set<string>(), now = Date.now()): { state: AppState; sync: SyncState; changed: boolean } {
  const recs = toRecords(state);
  const known = { ...sync.known };
  let clock = sync.clock;
  let changed = false;
  for (const c of incoming) {
    clock = receive(clock, c.hlc, deviceId, now);
    const mine = known[c.key];
    if (mine && mine.hlc >= c.hlc) continue;
    if (inFlight.has(c.key)) continue;
    known[c.key] = { hlc: c.hlc, hash: c.data === null ? null : hash(c.data) };
    if (c.data === null) {
      if (recs.delete(c.key)) changed = true;
    } else if (recs.get(c.key) !== c.data) {
      recs.set(c.key, c.data);
      changed = true;
    }
  }
  return { state: changed ? fromRecords(recs, state) : state, sync: { ...sync, clock, known }, changed };
}

export async function encodeChanges(keys: HouseholdKeys, householdId: string, changes: Change[]): Promise<WireRecord[]> {
  return Promise.all(
    changes.map(async (c) => {
      const id = await opaqueId(keys, c.key);
      const sealed = await seal(keys, householdId, id, JSON.stringify({ k: c.key, d: c.data }));
      return { id, hlc: c.hlc, ...sealed };
    }),
  );
}

export async function decodeRecords(keys: HouseholdKeys, householdId: string, rows: WireRecord[]): Promise<Change[]> {
  const out: Change[] = [];
  for (const r of rows) {
    const body = JSON.parse(await open(keys, householdId, r.id, r));
    out.push({ key: body.k, hlc: r.hlc, data: body.d });
  }
  return out;
}

/**
 * One full sync round: stamp local edits, pull everything new (last edit wins), then push.
 * Returns the merged state; callers should apply `incoming` to the live state, not replace it,
 * if the user kept editing meanwhile.
 */
export async function syncOnce(state: AppState, sync: SyncState, cfg: SyncConfig, remote: Remote, now = Date.now()) {
  const keys = await deriveKeys(cfg.secret, cfg.householdId);
  // Joining: send nothing, take the household's plan as it is.
  const local = sync.adopt ? { changes: [] as Change[], sync: { ...sync, known: {} } } : collectChanges(state, sync, cfg.deviceId, now);
  let s = local.sync;
  const incoming: Change[] = [];
  for (let guard = 0; guard < 100; guard++) {
    const rows = await remote.pull(s.cursor);
    if (!rows.length) break;
    incoming.push(...(await decodeRecords(keys, cfg.householdId, rows)));
    s = { ...s, cursor: Math.max(s.cursor, ...rows.map((r) => r.seq ?? 0)) };
    if (rows.length < 1000) break;
  }
  const base = sync.adopt ? { ...state, accounts: [], categories: [], transactions: [], bills: [], debts: [], goals: [], rules: [], budget: {} } : state;
  const merged = applyRemote(base, s, incoming, cfg.deviceId, new Set(), now);
  s = { ...merged.sync, adopt: false };
  if (sync.adopt) {
    // Everything this device now holds came from the household: remember it as known.
    for (const [key, json] of toRecords(merged.state)) if (!s.known[key]) s.known[key] = { hlc: s.clock ?? '0', hash: hash(json) };
  }
  // Only send local edits that are still the newest version of their record.
  const toSend = local.changes.filter((c) => s.known[c.key]?.hlc === c.hlc);
  for (let i = 0; i < toSend.length; i += 500) await remote.push(await encodeChanges(keys, cfg.householdId, toSend.slice(i, i + 500)));
  return { state: merged.state, sync: { ...s, lastSynced: new Date(now).toISOString() }, incoming, pushed: toSend.length };
}

/** A server that behaves like supabase/schema.sql, for tests and demos. */
export class MemoryRemote implements Remote {
  rows = new Map<string, WireRecord & { seq: number }>();
  seq = 0;
  async push(records: WireRecord[]) {
    for (const r of records) {
      const cur = this.rows.get(r.id);
      if (cur && !(r.hlc > cur.hlc)) continue;
      this.rows.set(r.id, { ...r, seq: ++this.seq });
    }
  }
  async pull(since: number) {
    return [...this.rows.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq).slice(0, 1000);
  }
}
