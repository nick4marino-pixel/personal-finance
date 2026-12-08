import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState } from './types';
import { emptyState } from './defaults';
import { migrate } from './migrate';
import { LEGACY_LOCALSTORAGE_KEY, readRaw, requestPersistence, writeRaw } from './db';

/** Load from IndexedDB; on first run, move v1 data over from localStorage (kept as a fallback copy). */
export async function loadState(): Promise<AppState> {
  try {
    const raw = await readRaw();
    if (raw) return migrate(raw);
  } catch {
    // IndexedDB unavailable (rare private modes): fall through to localStorage.
  }
  try {
    const legacy = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (legacy) {
      const state = migrate(JSON.parse(legacy));
      await writeRaw(state).catch(() => {});
      return state;
    }
  } catch {
    // unreadable legacy data: start fresh rather than crash
  }
  return emptyState();
}

/** App state lives only on this device, in IndexedDB. */
export function useAppState() {
  const [state, setState] = useState<AppState | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    loadState().then((s) => {
      loaded.current = true;
      setState(s);
    });
    requestPersistence();
  }, []);

  useEffect(() => {
    if (loaded.current && state) writeRaw(state).catch(() => {});
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => (s ? fn(s) : s)), []);
  const replace = useCallback((s: AppState) => setState(s), []);
  return [state, update, replace] as const;
}

export function exportJson(state: AppState): string {
  return JSON.stringify(state);
}

export function importJson(text: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a Money Hub backup.");
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = parsed as any;
  if (!p || !Array.isArray(p.transactions)) throw new Error("This file isn't a Money Hub backup.");
  return migrate(p);
}
