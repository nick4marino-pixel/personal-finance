// Hybrid logical clock: "<15-digit ms>-<4-digit counter>-<device>". Sorts as text.
// Survives a phone with a wrong clock: a new stamp is always later than any stamp this
// device has already seen, so edits never go "back in time".

const pad = (n: number, w: number) => String(n).padStart(w, '0');

export interface Clock { ms: number; c: number; device: string }

export const format = (k: Clock) => `${pad(k.ms, 15)}-${pad(k.c, 4)}-${k.device}`;

export function parse(s: string): Clock {
  const [ms, c, ...rest] = s.split('-');
  return { ms: Number(ms), c: Number(c), device: rest.join('-') };
}

/** Next stamp for a local edit. */
export function tick(last: string | null, device: string, now = Date.now()): string {
  const prev = last ? parse(last) : { ms: 0, c: 0 };
  const ms = Math.max(prev.ms, now);
  const c = ms === prev.ms ? prev.c + 1 : 0;
  return format({ ms, c, device });
}

/** Fold a stamp seen from another device into our clock. */
export function receive(last: string | null, remote: string, device: string, now = Date.now()): string {
  const a = last ? parse(last) : { ms: 0, c: 0 };
  const b = parse(remote);
  const ms = Math.max(a.ms, b.ms, now);
  const c = ms === a.ms && ms === b.ms ? Math.max(a.c, b.c) + 1 : ms === a.ms ? a.c + 1 : ms === b.ms ? b.c + 1 : 0;
  return format({ ms, c, device });
}
