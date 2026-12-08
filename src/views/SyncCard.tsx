import { useEffect, useState } from 'react';
import { renderSVG } from 'uqr';
import type { AppState } from '../lib/types';
import { deriveKeys, generatePassphrase, newSecret, unwrapSecret, wrapSecret } from '../lib/sync/crypto';
import { createHousehold, fetchWrapped } from '../lib/sync/supabase';
import { saveSyncConfig, type SyncStatus } from '../lib/sync/useSync';
import type { SyncConfig } from '../lib/sync/engine';
import { timeAgo } from '../lib/backup';
import { uid } from '../lib/money';
import { Card, Fold } from './ui';
import { joinHousehold, pairingLink } from '../lib/sync/pairing';

const qr = (text: string) => `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(text, { border: 2 }))}`;

export function SyncCard({ state, status, syncNow, reload, replace }: {
  state: AppState;
  status: SyncStatus;
  syncNow: () => void;
  reload: () => Promise<unknown>;
  replace: (s: AppState) => void;
}) {
  const cfg = status.config;
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [pass, setPass] = useState(generatePassphrase());
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'start' | 'join'>('start');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [showPair, setShowPair] = useState(false);
  const [kitPass, setKitPass] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const cleanUrl = (u: string) => u.trim().replace(/\/+$/, '');
  const validUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cleanUrl(url));

  const start = async () => {
    if (!validUrl) return setMsg('The project URL should look like https://abcd1234.supabase.co');
    if (key.trim().length < 20) return setMsg('Paste the anon (publishable) key from Project Settings → API.');
    if (pass.trim().split(/[\s-]+/).length < 4 && pass.trim().length < 16) return setMsg('Use the suggested passphrase, or one at least as long.');
    setBusy(true);
    setMsg('Setting up… this takes a few seconds.');
    try {
      const householdId = crypto.randomUUID();
      const secret = newSecret();
      const keys = await deriveKeys(secret, householdId);
      const wrapped = await wrapSecret(secret, pass);
      await createHousehold(cleanUrl(url), key.trim(), householdId, keys.token, wrapped);
      const c: SyncConfig = { householdId, secret, url: cleanUrl(url), anonKey: key.trim(), deviceId: uid().slice(0, 8) };
      await saveSyncConfig(c, true);
      setKitPass(pass);
      await reload();
      syncNow();
      setShowPair(true);
      setMsg('Sync is on. Print the recovery kit now, then pair the other phone.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!validUrl) return setMsg('The project URL should look like https://abcd1234.supabase.co');
    if (!/^[0-9a-f-]{36}$/i.test(code.trim())) return setMsg('The household code is the long code on the recovery kit.');
    setBusy(true);
    setMsg('Unlocking… this takes a few seconds.');
    try {
      const wrapped = await fetchWrapped(cleanUrl(url), key.trim(), code.trim().toLowerCase());
      const secret = await unwrapSecret(wrapped, pass);
      await joinHousehold({ h: code.trim().toLowerCase(), s: secret, u: cleanUrl(url), k: key.trim() }, replace);
      await reload();
      syncNow();
      setMsg('Joined. Your household plan is downloading.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (!window.confirm('Stop syncing on this device? Your data stays here; the other phone keeps syncing.')) return;
    await saveSyncConfig(null);
    await reload();
    setShowPair(false);
  };

  if (!cfg) {
    return (
      <Fold title="Sync between phones" note="Off">
        <p className="hint">Keep both of your phones and laptops in step. Everything is encrypted on this device before it's sent, so the sync server only ever stores scrambled data.</p>
        <div className="segmented" role="group" aria-label="Sync setup">
          <button aria-pressed={mode === 'start'} onClick={() => setMode('start')}>First device</button>
          <button aria-pressed={mode === 'join'} onClick={() => { setMode('join'); setPass(''); }}>Join with a code</button>
        </div>
        <p className="hint">
          {mode === 'start'
            ? 'From your Supabase project (Project Settings → API), paste the Project URL and the anon or publishable key. If the other phone already uses sync, scan its pairing code instead.'
            : "Usually easier: on the phone that already syncs, open Settings → Add a device and scan the code with this phone's camera."}
        </p>
        <div className="form-row">
          <label>Supabase project URL<input inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="https://abcd1234.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
          <label>Anon / publishable key<input autoCapitalize="off" autoCorrect="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} /></label>
        </div>
        {mode === 'join' && (
          <div className="form-row">
            <label>Household code<input autoCapitalize="off" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} /></label>
          </div>
        )}
        <div className="form-row">
          <label>Household passphrase<input autoCapitalize="off" autoCorrect="off" spellCheck={false} value={pass} onChange={(e) => setPass(e.target.value)} /></label>
          {mode === 'start' && <button className="small" onClick={() => setPass(generatePassphrase())}>New words</button>}
        </div>
        {mode === 'start' && <p className="hint">Write the passphrase down. It can't be recovered, and you'll need it to add a device without the pairing code.</p>}
        {mode === 'join' && <p className="hint">Joining replaces what's on this device with your household plan. Save a backup first if this device has data you want.</p>}
        <button className="primary" disabled={busy} onClick={mode === 'start' ? start : join}>{busy ? 'Working…' : mode === 'start' ? 'Turn on sync' : 'Join household'}</button>
        {msg && <p className={/n't|wrong|should|Couldn|failed|No household|Paste|Use the/.test(msg) ? 'err' : 'ok'}>{msg}</p>}
      </Fold>
    );
  }

  const link = pairingLink(cfg);
  return (
    <Card title="Sync between phones">
      <p>
        {status.syncing ? 'Syncing…' : <>Last synced: <strong>{timeAgo(status.lastSynced)}</strong></>}
        {status.error && <span className="err"> · {status.error}</span>}
      </p>
      <div className="toolbar">
        <button onClick={() => syncNow()}>Sync now</button>
        <button onClick={() => setShowPair((v) => !v)}>{showPair ? 'Hide pairing code' : 'Add a device'}</button>
        <button onClick={() => window.print()}>Print recovery kit</button>
        <button className="link" onClick={turnOff}>Turn off on this device</button>
      </div>
      {showPair && (
        <div className="pair">
          <img src={qr(link)} alt="Pairing code. Scan it with the other phone's camera." width={220} height={220} />
          <p className="hint">On the other phone, scan this with the camera and open the link. Anyone with this code can see your household plan, so only show it to each other.</p>
          <button className="small" onClick={() => navigator.clipboard?.writeText(link).then(() => setMsg('Pairing link copied.'))}>Copy pairing link</button>
        </div>
      )}
      {msg && <p className="ok">{msg}</p>}
      <section className="recovery-kit" aria-hidden="true">
        <h1>Money Hub recovery kit</h1>
        <p>Keep this somewhere safe, like with your important papers. Anyone with it can open your household plan.</p>
        <p><strong>Household code:</strong> {cfg.householdId}</p>
        {kitPass && <p><strong>Passphrase:</strong> {kitPass}</p>}
        {!kitPass && <p><strong>Passphrase:</strong> the words you chose when you turned on sync.</p>}
        <p><strong>Sync server:</strong> {cfg.url}</p>
        <p>To add a phone: scan this code with its camera.</p>
        <img src={qr(link)} alt="" width={260} height={260} />
        <p className="small">Printed {new Date().toLocaleDateString()} · {state.goals.length} goals, {state.transactions.length} transactions at the time.</p>
      </section>
    </Card>
  );
}
