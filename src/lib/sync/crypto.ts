// Household keys. One random 256-bit household secret per household; everything else is
// derived from it with HKDF. The secret never leaves a device except:
//   * inside a pairing link/QR code (after the #, which browsers never send to a server), or
//   * locked with your passphrase (PBKDF2-SHA256, 600k) as the "wrapped key" on the server.

const enc = new TextEncoder();
const dec = new TextDecoder();
export const PBKDF2_ITERATIONS = 600_000;

export const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export interface HouseholdKeys {
  enc: CryptoKey; // AES-GCM-256 for records
  mac: CryptoKey; // HMAC-SHA256 for opaque record IDs
  token: string; // proves membership to the server (server stores only its SHA-256)
}

export const newSecret = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export async function deriveKeys(secretB64: string, householdId: string): Promise<HouseholdKeys> {
  const ikm = await crypto.subtle.importKey('raw', unb64url(secretB64) as BufferSource, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const info = (label: string) => enc.encode(`money-hub/${label}/${householdId}`);
  const salt = enc.encode('money-hub-v1');
  const encKey = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: info('enc') }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const mac = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: info('mac') }, ikm, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
  const tokenBits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: info('token') }, ikm, 256);
  return { enc: encKey, mac, token: b64url(new Uint8Array(tokenBits)) };
}

/** Opaque server-side ID for a record key, so the server can't tell a bill from a transaction. */
export async function opaqueId(keys: HouseholdKeys, key: string): Promise<string> {
  return hex(await crypto.subtle.sign('HMAC', keys.mac, enc.encode(key))).slice(0, 40);
}

export interface Sealed { nonce: string; ciphertext: string }

export async function seal(keys: HouseholdKeys, householdId: string, id: string, plaintext: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: enc.encode(`${householdId}/${id}`) }, keys.enc, enc.encode(plaintext));
  return { nonce: b64url(iv), ciphertext: b64url(new Uint8Array(ct)) };
}

export async function open(keys: HouseholdKeys, householdId: string, id: string, s: Sealed): Promise<string> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64url(s.nonce) as BufferSource, additionalData: enc.encode(`${householdId}/${id}`) },
    keys.enc,
    unb64url(s.ciphertext) as BufferSource,
  );
  return dec.decode(pt);
}

async function passKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Lock the household secret with a passphrase: "v1.<iterations>.<salt>.<iv>.<ciphertext>". */
export async function wrapSecret(secretB64: string, passphrase: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await passKey(passphrase, salt, iterations);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, k, enc.encode(secretB64));
  return ['v1', iterations, b64url(salt), b64url(iv), b64url(new Uint8Array(ct))].join('.');
}

export async function unwrapSecret(wrapped: string, passphrase: string): Promise<string> {
  const [v, iter, salt, iv, ct] = wrapped.split('.');
  if (v !== 'v1') throw new Error('This household was made by a newer Money Hub. Update the app.');
  const k = await passKey(passphrase, unb64url(salt), Number(iter));
  try {
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64url(iv) as BufferSource }, k, unb64url(ct) as BufferSource));
  } catch {
    throw new Error("That passphrase doesn't match this household. Check it and try again.");
  }
}

const WORDS = 'acorn amber anchor apple arrow aspen autumn badge bagel bamboo banjo basil beacon berry birch bison blossom bluff bonfire breeze brick brook cabin cactus camel candle canoe canyon cedar cello chalk cherry cider clover cobalt comet copper coral cotton cove crane cricket crystal dahlia daisy delta denim dune eagle ember fable falcon fern fiddle fjord flint forest fossil fox galaxy garnet geyser ginger glacier granite grove harbor hazel heron hickory honey husky iris island ivory jasper juniper kayak kelp kettle kiwi lagoon lantern lark lemon lilac linen lotus lunar maple marble meadow melon mesa mint mocha moss nectar nimbus nutmeg oak oasis olive onyx orchid otter owl paddle panda pebble pepper pine plum pollen pony prairie quartz quill raven reef ridge river robin saffron sage salmon sequoia shadow shell sierra slate sparrow spruce summit swan tango thistle thunder tide timber topaz trail tulip tundra velvet violet walnut willow wren yarrow zephyr'.split(' ');

/** A passphrase of random words, easy to read aloud and type on a phone (~6 words ≈ 46 bits). */
export function generatePassphrase(n = 6): string {
  const out: string[] = [];
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  for (let i = 0; i < n; i++) out.push(WORDS[buf[i] % WORDS.length]);
  return out.join('-');
}
