import type { AppState } from '../types';
import { emptyState } from '../defaults';
import { emptySyncState, type SyncConfig } from './engine';
import { writeRaw } from '../db';
import { uid } from '../money';
import { saveSyncConfig } from './useSync';

export interface PairingInfo { h: string; s: string; u: string; k: string }

export const pairingLink = (cfg: SyncConfig) => {
  const payload = btoa(JSON.stringify({ h: cfg.householdId, s: cfg.secret, u: cfg.url, k: cfg.anonKey } satisfies PairingInfo));
  return `${location.origin}${location.pathname}#join=${encodeURIComponent(payload)}`;
};

export function readPairingFromHash(): PairingInfo | null {
  const m = location.hash.match(/#join=([^&]+)/);
  if (!m) return null;
  try {
    const p = JSON.parse(atob(decodeURIComponent(m[1])));
    return p.h && p.s && p.u && p.k ? p : null;
  } catch {
    return null;
  }
}

/** Join a household on this device. Starts this device fresh; the household's plan arrives on first sync. */
export async function joinHousehold(info: PairingInfo, replace: (s: AppState) => void) {
  const cfg: SyncConfig = { householdId: info.h, secret: info.s, url: info.u, anonKey: info.k, deviceId: uid().slice(0, 8) };
  await saveSyncConfig(cfg);
  await writeRaw(emptySyncState(true), 'sync-state');
  replace(emptyState());
}

