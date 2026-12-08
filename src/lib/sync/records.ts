import type { AppState } from '../types';

// The household plan as separate records, so two phones can edit different things at once.
// Device-only settings (theme, last backup) are never synced.

export type RecordMap = Map<string, string>; // key -> canonical JSON

/** JSON with object keys sorted, so the same content always gives the same text on every device. */
export function canonical(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.keys(val).sort().filter((k) => val[k] !== undefined).map((k) => [k, val[k]]))
      : val,
  );
}

const LISTS = [
  ['acct', 'accounts'],
  ['cat', 'categories'],
  ['txn', 'transactions'],
  ['bill', 'bills'],
  ['debt', 'debts'],
  ['goal', 'goals'],
  ['rule', 'rules'],
  ['settle', 'settlements'],
] as const;

export function toRecords(s: AppState): RecordMap {
  const m: RecordMap = new Map();
  for (const [prefix, field] of LISTS) for (const item of s[field] as { id: string }[]) m.set(`${prefix}:${item.id}`, canonical(item));
  for (const [month, plan] of Object.entries(s.budget)) m.set(`budget:${month}`, canonical(plan));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { theme, ...shared } = s.settings;
  m.set('settings', canonical(shared));
  for (const [k, v] of Object.entries(s.plans)) if (v !== undefined) m.set(`plan:${k}`, canonical(v));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { lastBackup, ...sharedMeta } = s.meta;
  m.set('meta', canonical(sharedMeta));
  return m;
}

/** Rebuild state from records, keeping this device's own settings from `local`. */
export function fromRecords(m: RecordMap, local: AppState): AppState {
  const out: AppState = { ...local, budget: {}, plans: {} };
  for (const [, field] of LISTS) (out as unknown as Record<string, unknown[]>)[field] = [];
  const order = new Map<string, number>();
  for (const [prefix, field] of LISTS) {
    // Keep the existing order on this device; new items go at the end.
    (local[field] as { id: string }[]).forEach((x, i) => order.set(`${prefix}:${x.id}`, i));
  }
  const lists: Record<string, [number, unknown][]> = {};
  for (const [key, json] of m) {
    const [prefix, ...rest] = key.split(':');
    const id = rest.join(':');
    if (prefix === 'budget') out.budget[id] = JSON.parse(json);
    else if (prefix === 'plan') (out.plans as Record<string, unknown>)[id] = JSON.parse(json);
    else if (key === 'settings') out.settings = { ...local.settings, ...JSON.parse(json), theme: local.settings.theme };
    else if (key === 'meta') out.meta = { ...JSON.parse(json), lastBackup: local.meta.lastBackup };
    else {
      const field = LISTS.find(([p]) => p === prefix)?.[1];
      if (!field) continue;
      (lists[field] ??= []).push([order.get(key) ?? Number.MAX_SAFE_INTEGER, JSON.parse(json)]);
    }
  }
  for (const [field, items] of Object.entries(lists)) {
    (out as unknown as Record<string, unknown[]>)[field] = items.sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  }
  return out;
}

/** Small, fast string hash (FNV-1a, 53-bit) for spotting changed records. Not for security. */
export function hash(s: string): string {
  let h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
