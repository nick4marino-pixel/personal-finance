// Encrypted backup files. AES-GCM-256 with a key stretched from a passphrase by
// PBKDF2-SHA256 (600,000 iterations, OWASP 2023). Nothing here leaves the device.

const ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export interface BackupFile {
  app: 'money-hub';
  kind: 'encrypted-backup';
  v: 1;
  kdf: { name: 'PBKDF2-SHA256'; iterations: number; salt: string };
  iv: string;
  data: string;
  created: string;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBackup(plaintext: string, passphrase: string, iterations = ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, enc.encode(plaintext)));
  const file: BackupFile = {
    app: 'money-hub',
    kind: 'encrypted-backup',
    v: 1,
    kdf: { name: 'PBKDF2-SHA256', iterations, salt: b64(salt) },
    iv: b64(iv),
    data: b64(ct),
    created: new Date().toISOString(),
  };
  return JSON.stringify(file);
}

export function isEncryptedBackup(text: string): boolean {
  try {
    const f = JSON.parse(text);
    return f?.app === 'money-hub' && f?.kind === 'encrypted-backup';
  } catch {
    return false;
  }
}

export async function decryptBackup(text: string, passphrase: string): Promise<string> {
  const f = JSON.parse(text) as BackupFile;
  const key = await deriveKey(passphrase, unb64(f.kdf.salt), f.kdf.iterations);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) as BufferSource }, key, unb64(f.data) as BufferSource);
    return dec.decode(pt);
  } catch {
    throw new Error("That passphrase doesn't open this backup. Check it and try again.");
  }
}

/** "just now", "3 hours ago", "2 days ago", "never". */
export function timeAgo(iso: string | undefined, now = Date.now()): string {
  if (!iso) return 'never';
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} minutes ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
