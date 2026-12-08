import { describe, expect, it } from 'vitest';
import { decryptBackup, encryptBackup, isEncryptedBackup, timeAgo } from '../src/lib/backup';

describe('encrypted backup', () => {
  it('round-trips with the right passphrase and rejects the wrong one', async () => {
    const file = await encryptBackup('{"hello":"world"}', 'correct horse battery', 1000);
    expect(isEncryptedBackup(file)).toBe(true);
    expect(file).not.toContain('hello');
    expect(await decryptBackup(file, 'correct horse battery')).toBe('{"hello":"world"}');
    await expect(decryptBackup(file, 'wrong')).rejects.toThrow(/passphrase/);
  });
  it('uses fresh salt and nonce each time', async () => {
    const a = JSON.parse(await encryptBackup('x', 'p', 1000));
    const b = JSON.parse(await encryptBackup('x', 'p', 1000));
    expect(a.iv).not.toBe(b.iv);
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
  });
  it('defaults to 600k iterations', async () => {
    expect(JSON.parse(await encryptBackup('x', 'p')).kdf.iterations).toBe(600000);
  });
  it('says how long ago in words', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    expect(timeAgo(undefined, now)).toBe('never');
    expect(timeAgo('2026-12-08T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-12-08T09:00:00Z', now)).toBe('3 hours ago');
    expect(timeAgo('2026-12-06T12:00:00Z', now)).toBe('2 days ago');
  });
});
