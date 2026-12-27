# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [2.1.0] - 2026-12-28

### Added

- Import wallets from seed phrases of 12 to 24 English words: choose **Import seed phrase** at the top of the import window. You decide how many wallets to take from each phrase. Only the private keys of these wallets are kept, never the phrase.
- The Master Gas Wallet can be set from a seed phrase. Only one wallet of it is taken, by its account number, and its address is shown first.

## [2.0.1] - 2026-12-24

### Security

- An RPC that never stops sending is cut off after 10 MB. Before, it could fill the memory of the computer or the browser tab until the request timed out.
- When you add a network, the error no longer repeats the first characters of what the address answered.

## [2.0.0] - 2026-12-23

First version of **EVM Multi-Wallet Manager**. It started from version 1 of [BSC Multi-Wallet Manager](https://github.com/antoniogfht/bsc-multi-wallet-manager), which continues in its own repository for BNB Smart Chain only. A `data` folder from version 1 can be used here: wallets, history and settings are kept.

### Added

- **Many networks.** Choose the network on the Dashboard: BNB Smart Chain, Ethereum, Base, Arbitrum One, OP Mainnet, Polygon, Avalanche, opBNB, Linea, Scroll, Gnosis, Celo and Sonic. The Windows app also has BNB Smart Chain Testnet and Ethereum Sepolia.
- **Add any other EVM network** by its RPC, with a search in a list of about 700 public networks. A network whose fees cannot be predicted is refused.
- Layer 1 fees of OP Stack networks and Scroll, and the changing gas of Arbitrum One, are part of the preview, the gas funding and the sweep.
- The gas of every coin transfer is requested from the network. This prepares the app for networks where a transfer to a wallet that was never used costs more than 21,000 gas, as on Ethereum Sepolia.
- Gas and batch settings are kept separately for every network. The settings from version 1 are used for BNB Smart Chain and its Testnet.
- Token discovery on Ethereum through Ethplorer, and token lists of Uniswap and CoinGecko.
- `RPC_URLS_<chain ID>` in `.env`, for every built-in network.
- Web version: the same app, running completely in the browser, with nothing to install. The data stays in the browser. Networks of your own can be added after you allow the page to contact servers outside its fixed list.
- Project website in English and Vietnamese, in the `site` folder.

### Changed

- The web version of this app is at <https://evm-wallet-manager.pages.dev/app/>. Browsers store wallets per address, so wallets saved at `bsc-wallet-manager.pages.dev/app/` stay with the BSC version.
- The network is chosen on the Dashboard instead of in Settings.
- A batch can be started, resumed or retried only while its own network is selected.
- `1rpc.io` is no longer used, because it often refused requests.

### Fixed

- `START.bat` compares the content of the source files instead of their dates. Before, an update copied from a ZIP file could keep the old interface running on the new server.

## [1.0.0] - 2026-12-14

First public version of the source code, published as BSC Multi-Wallet Manager.

### Features

- Import of private keys from a text box, TXT or CSV, with duplicate detection and an optional address check.
- BNB and BEP-20 balances through Multicall3, with failover between several RPC endpoints and a chain ID check.
- Token discovery through Binplorer, Binance Web3 and the PancakeSwap token list, and optionally through Binplorer, Moralis, Ankr or NodeReal with your own API key.
- Reference prices in USD from DefiLlama and DexScreener.
- Batch transfers of BNB or one BEP-20 token from many wallets to one destination: full balance, fixed amount, or only wallets above a minimum.
- Automatic gas funding from a Master Gas Wallet, and a sweep of the leftover BNB back to it.
- Preview and separate confirmation before every batch. Cancel, retry and resume.
- Recovery after a crash or power cut without duplicate transactions.
- Optional encrypted vault, lock button and auto-lock.
- Transaction history and export to CSV and Excel.
- English and Vietnamese interface.
- Demo mode with a simulated chain.

### Security

Hardening done during the internal review before publication:

- Crash recovery and cancellation ask the network before a signed transaction is treated as not sent.
- The gas limit of a transaction is capped, so a malicious token cannot burn a large fee.
- Seed phrases in an import file are refused, and secrets are never saved as wallet labels.
- Publicly known private keys are refused on BSC Mainnet, also as a destination and as the Master Gas Wallet.
- The API guard works on the matched route and cannot be bypassed with an encoded path.
- Password attempts are processed one at a time, and the waiting time applies to every password check.
- Stricter filtering of logs and provider errors. Redirects from external services are not followed.
