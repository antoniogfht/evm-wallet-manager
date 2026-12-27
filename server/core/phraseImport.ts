/** Parses seed phrases from the text box, TXT or CSV. Never puts the content of a line into an error message. */

import type { Address, ImportLineError } from '../../shared/types.ts';
import { AppError } from './errors.ts';
import { ADDRESS_RE, isPublicTestAddress, KEY_RE, LABEL_HEADER_RE, looksLikeSecret, MAX_IMPORT_LINES, wipeParsed } from './keyImport.ts';
import type { ParsedKey, ParseOutcome } from './keyImport.ts';
import { hasValidChecksum, isPhraseLength, isPhraseWord, phraseKeys } from './phrase.ts';
import { addressFromKey } from './signer.ts';
import { mapLimit, sleep } from './sync.ts';

const MIN_WORDS = 12;
const MAX_LABEL = 60;
/** Phrases worked out at the same time. */
const PARALLEL = 3;
/** Lines read in one go. */
const SLICE = 500;
/** Addresses worked out in one go. */
const ADDRESS_SLICE = 50;

interface Phrase {
  line: number;
  words: string[];
  /** Address written next to the phrase: only this wallet is imported. */
  declared: string | undefined;
  label: string;
}

/** "1. abandon 2. ability" and "Abandon Ability" are the same phrase as "abandon ability". */
const wordsOf = (text: string): string[] =>
  text.normalize('NFKD').toLowerCase().split(/\s+/).map((w) => w.replace(/^\d+[.):]?/, '')).filter(Boolean);
const isPhrase = (words: string[]): boolean => isPhraseLength(words.length) && words.every(isPhraseWord);

/** A phrase written with one word per line, as on the paper card of a wallet, becomes one line. */
function linesOf(text: string): string[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  // Long lists hold one phrase per line, no need to look.
  if (lines.length > 100) return lines;
  const words = lines.map(wordsOf).filter((w) => w.length > 0);
  return words.every((w) => w.length === 1) && isPhrase(words.flat()) ? [words.flat().join(' ')] : lines;
}

function cellsOf(line: string): string[] {
  const cells = line.split(/[,;\t]/).map((f) => f.trim().replace(/^["']|["']$/g, '').trim());
  const tokens = (cells[0] ?? '').split(/\s+/);
  if (cells.length > 1 || tokens.length <= MIN_WORDS) return cells;
  // A phrase and its address with only a space between them.
  if (ADDRESS_RE.test(tokens.at(-1) ?? '')) return [tokens.slice(0, -1).join(' '), tokens.at(-1) as string];
  if (ADDRESS_RE.test(tokens[0] ?? '')) return [tokens[0] as string, tokens.slice(1).join(' ')];
  return cells;
}

/** The seed phrase of a row, in one cell or with one word per cell, and the other cells of the row. */
function findPhrase(cells: string[]): { words: string[]; rest: string[] } | null {
  const whole = cells.findIndex((c) => isPhrase(wordsOf(c)));
  if (whole >= 0) return { words: wordsOf(cells[whole] as string), rest: cells.map((c, i) => (i === whole ? '' : c)) };
  // One word per cell: only a complete run counts. Taking 12 words out of 13 would silently open another wallet.
  const isWord = cells.map((c) => isPhraseWord(c.toLowerCase()));
  for (let start = 0; start < cells.length; start++) {
    if (!isWord[start]) continue;
    let end = start;
    while (isWord[end]) end++;
    if (isPhraseLength(end - start)) {
      return { words: cells.slice(start, end).map((c) => c.toLowerCase()), rest: cells.map((c, i) => (i >= start && i < end ? '' : c)) };
    }
    start = end;
  }
  return null;
}

function describeInvalid(fields: string[]): string {
  const longest = fields.map(wordsOf).reduce((a, b) => (b.length > a.length ? b : a), []);
  const words = longest.length > 1 ? longest : fields.filter((f) => /^[a-z]{3,8}$/i.test(f)).map((f) => f.toLowerCase());
  if (words.length >= MIN_WORDS || words.filter(isPhraseWord).length >= MIN_WORDS / 2) {
    if (!isPhraseLength(words.length)) return `A seed phrase has 12, 15, 18, 21 or 24 words. This line has ${words.length}`;
    const wrong = words.findIndex((w) => !isPhraseWord(w));
    if (wrong >= 0) return `Word ${wrong + 1} of the seed phrase is not in the English word list. It may be misspelled`;
  }
  return 'No seed phrase found (12 to 24 English words)';
}

async function readLines(text: string): Promise<{ phrases: Phrase[]; errors: ImportLineError[] }> {
  const phrases: Phrase[] = [];
  const errors: ImportLineError[] = [];
  /** Label column from the header row. undefined = no header, -1 = the header has no label column. */
  let labelColumn: number | undefined;
  for (const [i, content] of linesOf(text).entries()) {
    if (i % SLICE === SLICE - 1) await sleep(0);
    const line = i + 1;
    const cells = cellsOf(content);
    const fields = cells.filter((f) => f !== '');
    if (fields.length === 0) continue;
    const fail = (message: string): void => {
      errors.push({ line, message });
    };
    if (fields.some((f) => KEY_RE.test(f))) {
      fail('This line has a private key. Choose private key at the top of this window');
      continue;
    }
    const found = findPhrase(cells);
    if (!found) {
      const isHeader =
        line === 1 &&
        fields.every((f) => f.length < 32) &&
        fields.length < MIN_WORDS &&
        fields.some((f) => /phrase|mnemonic|seed|address|label|name|ví/i.test(f));
      if (isHeader) labelColumn = cells.findIndex((c) => LABEL_HEADER_RE.test(c));
      else fail(describeInvalid(fields));
      continue;
    }
    const { words, rest } = found;
    if (!hasValidChecksum(words)) {
      fail('All words are valid, but together they are not a seed phrase. A word may be wrong or in the wrong place');
      continue;
    }
    const addresses = rest.filter((f) => ADDRESS_RE.test(f));
    if (addresses.length > 1) {
      fail('This line has more than one address. Use one line for each wallet');
      continue;
    }
    const named = labelColumn === undefined ? undefined : (rest[labelColumn] ?? '');
    const label = named ?? rest.find((f) => f !== '' && !ADDRESS_RE.test(f) && !/^\d+$/.test(f)) ?? '';
    phrases.push({ line, words, declared: addresses[0], label: looksLikeSecret(label) ? '' : label });
  }
  return { phrases, errors };
}

/** One wallet of a single phrase, counted from 1 like the accounts in a wallet app. The caller wipes the key. */
export async function parsePhraseWallet(phrase: string, account: number, allowPublicTestKeys: boolean): Promise<ParsedKey> {
  const { keys, errors } = await parsePhraseList(phrase, { allowPublicTestKeys, accounts: account });
  // One phrase gives exactly `account` wallets. Anything else is a longer list or an unwanted address column.
  const wallet = keys[account - 1];
  const single = errors.length === 0 && keys.length === account && wallet !== undefined;
  wipeParsed(keys.filter((k) => !single || k !== wallet));
  if (!single) throw new AppError('BAD_KEY', errors[0]?.message ?? 'Enter exactly one seed phrase');
  return wallet;
}

/** The first `accounts` wallets of every phrase, or the one whose address stands next to it. */
export async function parsePhraseList(text: string, options: { allowPublicTestKeys: boolean; accounts: number }): Promise<ParseOutcome> {
  const { accounts } = options;
  const { phrases, errors } = await readLines(text);
  if (phrases.length * accounts > MAX_IMPORT_LINES) {
    throw new AppError('TOO_MANY', `You can import at most ${MAX_IMPORT_LINES.toLocaleString('en-US')} wallets at a time. Lower the number of wallets per seed phrase`);
  }
  const derived = (await mapLimit(phrases, PARALLEL, ({ words }) => phraseKeys(words, accounts))).flat();
  const addresses: Address[] = [];
  for (const key of derived) {
    if (addresses.length % ADDRESS_SLICE === ADDRESS_SLICE - 1) await sleep(0);
    addresses.push(addressFromKey(key));
  }
  const keys: ParsedKey[] = [];
  const duplicates: Address[] = [];
  const seen = new Set<Address>();
  phrases.forEach(({ line, words, declared, label }, p) => {
    let wallets = Array.from({ length: accounts }, (_, n) => ({
      n,
      address: addresses[p * accounts + n] as Address,
      key: derived[p * accounts + n] as Buffer,
    }));
    const refuse = (message: string): void => {
      for (const w of wallets) w.key.fill(0);
      errors.push({ line, message });
    };
    if (!options.allowPublicTestKeys && (new Set(words).size <= 3 || wallets.some((w) => isPublicTestAddress(w.address)))) {
      return refuse('This seed phrase is public or easy to guess, so anyone could take the funds. Import refused');
    }
    if (declared) {
      const match = wallets.find((w) => w.address.toLowerCase() === declared.toLowerCase());
      if (!match) return refuse(`The address on this line is not among the first ${accounts} wallets of its seed phrase`);
      for (const w of wallets) if (w !== match) w.key.fill(0);
      wallets = [match];
    }
    for (const { n, address, key } of wallets) {
      if (seen.has(address)) {
        key.fill(0);
        duplicates.push(address);
        continue;
      }
      seen.add(address);
      const suffix = label && wallets.length > 1 ? ` #${n + 1}` : '';
      keys.push({ line, address, key, label: label.slice(0, MAX_LABEL - suffix.length) + suffix });
    }
  });
  return { keys, duplicates, errors: errors.sort((a, b) => a.line - b.line) };
}
