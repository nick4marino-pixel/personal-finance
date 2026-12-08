import { useCallback, useEffect, useState } from 'react';
import type { AppState } from './types';
import { emptyState } from './defaults';

const KEY = 'money-hub:v1';

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as AppState;
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

/** App state lives only in this browser's localStorage. Use Backup to export it. */
export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  return [state, update, setState] as const;
}

export function exportJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function importJson(text: string): AppState {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.transactions)) throw new Error('Not a Money Hub backup file.');
  return { ...emptyState(), ...parsed };
}
