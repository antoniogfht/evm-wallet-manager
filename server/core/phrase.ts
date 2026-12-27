/**
 * From a seed phrase (BIP39, English) to the private keys of its wallets, on the path m/44'/60'/0'/0/n that MetaMask,
 * Rabby, Trust Wallet and most other EVM wallets use.
 *
 * WebCrypto and viem run the same way in Node.js and in the browser.
 */

import { sha256 } from 'viem';
import { english, HDKey } from 'viem/accounts';

const WORD_INDEX = new Map(english.map((w, i) => [w, i]));
const ROUNDS = 2048;
const ACCOUNT_PATH = "m/44'/60'/0'/0";
/** Wallets worked out in one go. */
const SLICE = 100;

export const isPhraseWord = (word: string): boolean => WORD_INDEX.has(word);
export const isPhraseLength = (n: number): boolean => n >= 12 && n <= 24 && n % 3 === 0;

/** The last word holds a checksum, which finds most wrong or swapped words. All words have to be in the list. */
export function hasValidChecksum(words: string[]): boolean {
  const bits = words.map((w) => (WORD_INDEX.get(w) as number).toString(2).padStart(11, '0')).join('');
  const checkLength = words.length / 3;
  const entropy = Uint8Array.from((bits.slice(0, -checkLength).match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const first = sha256(entropy, 'bytes')[0] as number;
  entropy.fill(0);
  return first.toString(2).padStart(8, '0').slice(0, checkLength) === bits.slice(-checkLength);
}

/** The private keys of the first `count` wallets. The caller wipes them. */
export async function phraseKeys(words: string[], count: number): Promise<Buffer[]> {
  const encoder = new TextEncoder();
  const password = await crypto.subtle.importKey('raw', encoder.encode(words.join(' ')), 'PBKDF2', false, ['deriveBits']);
  const salt = encoder.encode('mnemonic');
  const seed = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt, iterations: ROUNDS }, password, 512));
  const root = HDKey.fromMasterSeed(seed);
  seed.fill(0);
  const parent = root.derive(ACCOUNT_PATH);
  root.wipePrivateData();
  const keys: Buffer[] = [];
  for (let i = 0; i < count; i++) {
    if (i % SLICE === SLICE - 1) await new Promise((next) => setTimeout(next));
    const wallet = parent.deriveChild(i);
    keys.push(Buffer.from(wallet.privateKey as Uint8Array));
    wallet.wipePrivateData();
  }
  parent.wipePrivateData();
  return keys;
}
