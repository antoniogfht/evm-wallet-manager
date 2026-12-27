/** Import of seed phrases. Every phrase here is random or a published sample. */

import { randomInt } from 'node:crypto';
import { bytesToHex } from 'viem';
import { english, generateMnemonic, mnemonicToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';
import { phraseKeys } from '../../server/core/phrase.ts';
import { parsePhraseList } from '../../server/core/phraseImport.ts';

const PUBLIC = 'test test test test test test test test test test test junk';
const addressOf = (phrase: string, n = 0): string => mnemonicToAccount(phrase, { addressIndex: n }).address;
const parse = (text: string, accounts = 1, allowPublicTestKeys = false) => parsePhraseList(text, { accounts, allowPublicTestKeys });
const addresses = async (text: string, accounts = 1): Promise<string[]> => (await parse(text, accounts)).keys.map((k) => k.address);
const errorOf = async (text: string, accounts = 1): Promise<string> => {
  const r = await parse(text, accounts);
  expect(r.keys).toHaveLength(0);
  expect(r.errors).toHaveLength(1);
  return r.errors[0]?.message ?? '';
};

describe('wallets of a seed phrase', () => {
  it('are the published ones of Anvil and Hardhat', async () => {
    const r = await parse(PUBLIC, 3, true);
    expect(r.keys.map((k) => k.address)).toEqual([
      '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    ]);
  });

  it('match viem for every length of a phrase', async () => {
    for (const strength of [128, 160, 192, 224, 256] as const) {
      for (let i = 0; i < 6; i++) {
        const phrase = generateMnemonic(english, strength);
        const n = randomInt(1, 40);
        const keys = await phraseKeys(phrase.split(' '), n + 1);
        const expected = mnemonicToAccount(phrase, { addressIndex: n }).getHdKey().privateKey as Uint8Array;
        expect(bytesToHex(keys[n] as Buffer)).toBe(bytesToHex(expected));
      }
    }
  });
});

describe('list of seed phrases', () => {
  const a = generateMnemonic(english);
  const b = generateMnemonic(english, 256);

  it('takes the first wallets of each phrase in order and skips repeated ones', async () => {
    const r = await parse(`${a}\n\n${b}\r\n${a}`, 2);
    expect(r.keys.map((k) => k.address)).toEqual([addressOf(a), addressOf(a, 1), addressOf(b), addressOf(b, 1)]);
    expect(r.duplicates).toEqual([addressOf(a), addressOf(a, 1)]);
    expect(r.errors).toEqual([]);
  });

  it.each([
    ['capital letters and extra spaces', a.toUpperCase().replaceAll(' ', '   ')],
    ['numbered words', a.split(' ').map((w, i) => `${i + 1}. ${w}`).join(' ')],
    ['one word per line', a.replaceAll(' ', '\n')],
    ['one word per column', a.replaceAll(' ', ',')],
    ['quotes', `"${a}"`],
  ])('reads a phrase with %s', async (_name, text) => {
    expect(await addresses(text)).toEqual([addressOf(a)]);
  });

  it('a CSV with labels: several wallets of one phrase are numbered', async () => {
    const r = await parse(`name,seed phrase\nShop,${a}\n,${b}`, 2);
    expect(r.keys.map((k) => k.label)).toEqual(['Shop #1', 'Shop #2', '', '']);
  });

  it('a line with an address gives only that wallet, and is refused when it does not match', async () => {
    expect(await addresses(`${a},${addressOf(a, 2)}`, 5)).toEqual([addressOf(a, 2)]);
    expect(await addresses(`${a} ${addressOf(a).toLowerCase()}`)).toEqual([addressOf(a)]);
    expect(await errorOf(`${a},${addressOf(b)}`, 5)).toContain('not among the first 5 wallets');
  });

  it('explains what is wrong without repeating the words', async () => {
    const words = a.split(' ');
    const cases: [string, string][] = [
      [words.slice(1).join(' '), 'This line has 11'],
      [`${a} ${words[0]}`, 'This line has 13'],
      [`${a} ${words[0]}`.replaceAll(' ', ','), 'This line has 13'],
      [['zzzz', ...words.slice(1)].join(' '), 'Word 1 of the seed phrase'],
      ['abandon '.repeat(12), 'together they are not a seed phrase'],
      [`0x${'ab'.repeat(32)}`, 'has a private key'],
      [`${a},0x${'ab'.repeat(32)}`, 'has a private key'],
      ['hello', 'No seed phrase found'],
    ];
    for (const [text, message] of cases) {
      const got = await errorOf(text);
      expect(got).toContain(message);
      expect(got).not.toContain(words.slice(1, 4).join(' '));
    }
  });

  it('refuses phrases that anyone knows', async () => {
    for (const phrase of [PUBLIC, `${'abandon '.repeat(11)}about`]) expect(await errorOf(phrase, 3)).toContain('public or easy to guess');
  });

  it('refuses more wallets than the list can hold, before any work', async () => {
    await expect(parse(`${a}\n${b}`, 2501)).rejects.toThrow('at most 5,000 wallets');
  });
});
