import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState } from '../types';
import { readRaw, writeRaw } from '../db';
import { applyRemote, emptySyncState, syncOnce, type SyncConfig, type SyncState } from './engine';
import { deriveKeys } from './crypto';
import { supabaseRemote } from './supabase';
import { hash, toRecords } from './records';

const CFG_KEY = 'sync-config';
const STATE_KEY = 'sync-state';

export interface SyncStatus {
  config: SyncConfig | null;
  lastSynced?: string;
  syncing: boolean;
  error: string | null;
}

export async function loadSyncConfig(): Promise<SyncConfig | null> {
  return ((await readRaw(CFG_KEY).catch(() => null)) as SyncConfig | null) ?? null;
}
export async function saveSyncConfig(cfg: SyncConfig | null, fresh = false) {
  await writeRaw(cfg, CFG_KEY);
  if (fresh || !cfg) await writeRaw(emptySyncState(), STATE_KEY);
}

/** Keeps this device in sync while the app is open: after edits, every minute, and when back online. */
export function useSync(state: AppState | null, update: (fn: (s: AppState) => AppState) => void) {
  const [status, setStatus] = useState<SyncStatus>({ config: null, syncing: false, error: null });
  const stateRef = useRef(state);
  stateRef.current = state;
  const running = useRef(false);
  const again = useRef(false);

  const reload = useCallback(async () => {
    const config = await loadSyncConfig();
    const ss = ((await readRaw(STATE_KEY).catch(() => null)) as SyncState | null) ?? emptySyncState();
    setStatus((s) => ({ ...s, config, lastSynced: ss.lastSynced, error: null }));
    return config;
  }, []);

  const run = useCallback(async () => {
    const snapshot = stateRef.current;
    if (!snapshot) return;
    if (running.current) {
      again.current = true;
      return;
    }
    const config = await loadSyncConfig();
    if (!config) return;
    running.current = true;
    setStatus((s) => ({ ...s, config, syncing: true }));
    try {
      const ss = ((await readRaw(STATE_KEY).catch(() => null)) as SyncState | null) ?? emptySyncState();
      const keys = await deriveKeys(config.secret, config.householdId);
      const remote = supabaseRemote(config.url, config.anonKey, config.householdId, keys.token);
      const res = await syncOnce(snapshot, ss, config, remote);
      const nextSync = res.sync;
      if (res.incoming.length) {
        update((live) => {
          if (live === snapshot) return res.state;
          // The user kept editing: apply only what came in, and leave their newer edits alone.
          const before = toRecords(snapshot);
          const now = toRecords(live);
          const inFlight = new Set([...now.keys(), ...before.keys()].filter((k) => hash(now.get(k) ?? '') !== hash(before.get(k) ?? '')));
          const r = applyRemote(live, { ...ss, known: { ...ss.known } }, res.incoming, config.deviceId, inFlight);
          return r.state;
        });
      }
      await writeRaw(nextSync, STATE_KEY);
      setStatus({ config, syncing: false, error: null, lastSynced: nextSync.lastSynced });
    } catch (e) {
      setStatus((s) => ({ ...s, syncing: false, error: (e as Error).message }));
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        setTimeout(run, 500);
      }
    }
  }, [update]);

  // Load config once, then sync.
  useEffect(() => {
    reload().then((c) => c && run());
  }, [reload, run]);

  // After edits (debounced).
  useEffect(() => {
    if (!state || !status.config) return;
    const t = setTimeout(run, 2000);
    return () => clearTimeout(t);
  }, [state, status.config, run]);

  // Every minute, when the app comes back to the front, and when back online.
  useEffect(() => {
    const onWake = () => document.visibilityState === 'visible' && run();
    const iv = setInterval(() => document.visibilityState === 'visible' && run(), 60_000);
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      clearInterval(iv);
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [run]);

  return { status, syncNow: run, reload };
}
