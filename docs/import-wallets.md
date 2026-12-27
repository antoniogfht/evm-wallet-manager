# Import many wallets

Vietnamese version: [docs/vi/import-wallets.md](vi/import-wallets.md).

Page **Wallets → Import wallets**.

## Steps

1. Paste a list of private keys or [seed phrases](#seed-phrases), or click **Choose TXT / CSV file** (1 MB at most).
2. Click **Check**. The app derives the address of each key and reports bad lines and duplicates. Nothing is saved yet.
3. **Compare the addresses shown with your own wallets.** This is the surest way to know you did not paste the wrong keys.
4. Click **Import … wallets**.
5. Click **Scan for new tokens** to find the tokens in your wallets.

You import a wallet once. It then appears on every network, because a private key has the same address on all EVM networks.

Keys are hidden in the input box and are never shown again after the import.

## Format

TXT, one key per line, with or without `0x`:

```text
0x<64 hex characters>
<64 hex characters>
```

CSV, with optional label and address, columns in any order, separated by commas, semicolons or tabs:

```text
private_key,label,address
0x<64 hex characters>,Marketing wallet,0x<wallet address>
0x<64 hex characters>,Backup wallet,
```

An address column is recommended: if the address does not match the key, that line is refused. Each import takes 5,000 lines at most.

## Seed phrases

Click **Import seed phrase** at the top of the import window. Write one phrase of 12, 15, 18, 21 or 24 English words per line. A single phrase may also be numbered or have one word per line. A CSV may have label and address columns:

```text
seed phrase,label,address
<12 to 24 English words>,Marketing wallet,0x<wallet address>
```

- **Wallets per seed phrase** takes the first wallets of every phrase in order: Account 1, 2, 3… in MetaMask, path `m/44'/60'/0'/0/n`. The default is 1. One import gives 5,000 wallets at most.
- If a line has an address, only that wallet is imported. It has to be among the number of wallets you set.
- The app keeps the private keys of the imported wallets, like any other key, and never saves the phrase. To load the keys again later without an encrypted vault, import the same phrases again.
- Not supported: phrases with an additional password (the "25th word"), other languages than English, and other paths, such as the one of Ledger Live from the second account on. In that case the addresses shown do not match your wallets: do not import them.

A seed phrase opens **every** wallet made from it. If you only need one wallet here, its private key is the safer thing to paste.

## What is refused

| Message | Meaning |
| --- | --- |
| This is a wallet address, not a private key | You pasted the address column |
| This looks like a seed phrase | Switch to **Import seed phrase** |
| Word … of the seed phrase is not in the English word list | That word is misspelled |
| All words are valid, but together they are not a seed phrase | A wrong word, or two words swapped |
| The address on this line is not among the first … wallets of its seed phrase | Wrong phrase, wrong address, or raise **Wallets per seed phrase** |
| This line contains a seed phrase | One column holds a seed phrase. Keep either the key or the phrase on a line |
| A private key must have exactly 64 hex characters | The key has missing or extra characters |
| The address on this line does not match the private key | Wrong key or wrong address |
| This private key is public or easy to guess | A well-known sample key. Money sent to it is lost |
| Skipped … duplicate keys | The key repeats in the list, or the wallet already has its key |

Bad lines do not block the valid ones.

## Using the same wallets next time

- **Default:** keys stay in RAM only. Closing the app or locking the wallets removes them, while the address list stays. Import the same file again and the keys attach to the right wallets, with labels and history kept.
- **Encrypted vault:** Settings → Security → **Create encrypted vault**, with a password of at least 10 characters. Next time you only enter the password. If you forget it, you have to import again from your own copy.

## After the import

- Click a column header to sort, search by address or label, or filter the wallets that hold a token.
- Select several wallets to copy their addresses or delete them together. Deleting only removes them from the app. Assets on the blockchain do not change, but make sure you still have a copy of the keys.
- **Export CSV** contains only addresses and balances, no private keys.
- Delete the TXT/CSV file with your keys when you no longer need it.
