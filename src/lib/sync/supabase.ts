import type { Remote, WireRecord } from './engine';

// Talks to the functions in supabase/schema.sql over plain HTTPS (no SDK, nothing else loaded).

async function rpc<T>(url: string, anonKey: string, fn: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn't reach the sync server. You may be offline; Money Hub will try again.");
  }
  if (!res.ok) {
    const text = await res.text();
    if (/wrong household or key/.test(text)) throw new Error('This device no longer has the right household key. Pair it again.');
    if (res.status === 404) throw new Error("The sync server isn't set up yet. Run supabase/schema.sql in your Supabase project.");
    if (res.status === 401) throw new Error('The Supabase key looks wrong. Copy the anon (publishable) key again.');
    throw new Error(`Sync failed (${res.status}). Money Hub will try again.`);
  }
  const t = await res.text();
  return (t ? JSON.parse(t) : null) as T;
}

export function supabaseRemote(url: string, anonKey: string, householdId: string, token: string): Remote {
  return {
    async push(records: WireRecord[]) {
      await rpc(url, anonKey, 'mh_push', { hid: householdId, token, records });
    },
    async pull(since: number) {
      return rpc<WireRecord[]>(url, anonKey, 'mh_pull', { hid: householdId, token, since });
    },
  };
}

export const createHousehold = (url: string, anonKey: string, hid: string, token: string, wrapped: string) =>
  rpc<null>(url, anonKey, 'mh_create', { hid, token, wrapped });

export const fetchWrapped = async (url: string, anonKey: string, hid: string) => {
  const w = await rpc<string | null>(url, anonKey, 'mh_wrapped', { hid });
  if (!w) throw new Error("No household with that code. Check the code and try again.");
  return w;
};
