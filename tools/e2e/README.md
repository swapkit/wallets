# Real wallet E2E

Drives the widget playground like a user, with real wallets, real browser extensions and real funds. For now it only runs locally, never in GitHub Actions.

## Run

Settings are read from `tools/e2e/.env`, which git ignores, or from the environment. No other `.env` file is read.

```bash
bun install && bun run build
cd tools/e2e
bunx playwright install chromium
bun run extensions:download   # first time only

cp .env.example .env          # and fill in the seed and the widget key
bun run funds:check           # what to top up in the test wallet, only reads
bun run test                  # everything that spends nothing
bun run test:all              # everything, spending real funds
bun run test:wallet-mode      # every wallet on every chain, see "Wallet mode"
bun run test:hardware         # Ledger and Trezor in their simulators, see "Hardware wallets"
```

Add part of a path to run less: `bun run test sign`, `bun run test:all history/own-swap`. `HEADED=1` shows the browser and `bun run report` opens the last report.

Tests run one at a time. `test:wallet-mode` can run two with `--fully-parallel --workers=2`; with more, wallets answer late and tests fail for it. Keep `sign` one at a time for the same reason, and the tests that spend because they share a wallet.

| Variable | Purpose |
| --- | --- |
| `E2E_SEED_PHRASE` | Test wallet seed |
| `E2E_KEYSTORE_JSON`, `E2E_KEYSTORE_PASSWORD` | Same wallet as an encrypted keystore |
| `SWAPKIT_WIDGET_ID`, `SWAPKIT_WIDGET_KEY` | Widget key from the SwapKit dashboard, used for balances, quotes and tracking. The dev API needs its own. `history`, `wallet-mode` and the tests that spend need it |
| `SWAPKIT_API_ENV=dev` | Uses the dev API |
| `E2E_MAX_SPEND_USD` | Most a run may swap in total, 50 by default |
| `E2E_MAX_FEES_USD` | Most a run may pay in fees for its real sends, 10 by default. A single send also stops above 2 USD, or above a fee of 1 USD |
| `E2E_CHAINS` | Only these chains in `wallet-mode/send`, by their SwapKit name: `BASE,SOL` |
| `E2E_NEAR_NAME` | A .near name of the test wallet, without `.near`, for `near-name`. If nobody has it, the test registers it for good |
| `E2E_VIDEO=1` | Records a video of each test, and holds each signing result for two seconds |
| `E2E_RPC_<CHAIN>` | Your own node for a chain, by its SwapKit name: `E2E_RPC_ETH`, `E2E_RPC_AVAX`, `E2E_RPC_SOL`... See "Own nodes" |
| `E2E_BLOCKBOOK_<CHAIN>` | Your own Blockbook for `BTC`, `BCH`, `LTC`, `DOGE`, `DASH` or `ZEC`, the part before `/api/v2` |
| `E2E_ADDRESS_<WALLET>_<CHAIN>` | The address a wallet shows on a chain where it does not come from the seed alone, for example `E2E_ADDRESS_OKX_TON`. Note it once and the suite checks that it never changes; without it that check shows as ➖ |
| `E2E_WIDGET_URL` | Test an already running widget instead of starting the playground |
| `E2E_EXTENSIONS_DIR` | Folder with the extension packages, `~/.swapkit-e2e/extensions` by default |

### Own nodes

Public nodes block an address that asks too much, and the widget then shows no fee or fails to send. With your own, for example from QuickNode, the widget uses them first and the public ones as a fallback. The suite uses them for its own reads too.

- **Bitcoin and the other UTXO chains need `E2E_BLOCKBOOK_<CHAIN>`**, not an RPC: coins and fees come from Blockbook, or from Blockchair without it. In QuickNode it is the Blockbook add-on: `https://<endpoint>.quiknode.pro/<token>/addon/3` for Bitcoin.
- **Extensions keep using their own nodes**, so what a wallet reads by itself is not affected.
- **The URLs hold your token** and end up in the traces of failed tests: do not share those reports.

## How it is organised

| Path | What it holds |
| --- | --- |
| `tests/<feature>/` | The tests, one folder per feature |
| `src/fixtures.ts` | Prepares each test: its funds, its wallet and the widget |
| `src/ui/` | Drives the widget |
| `src/wallets/` | Launches and drives each wallet |
| `src/hardware/` | Runs and drives the simulators of Ledger and Trezor |
| `src/chains/` | What each chain needs apart: addresses, fees and links |
| `src/balances.ts` | Reads the balances through the SDK |
| `src/rpc.ts` | Gives your own nodes to the widget and to the suite |
| `src/needed-funds.ts` | What each test needs in the test wallet, also read by `funds:check` |
| `src/funding.ts`, `src/spending.ts` | Checks the funds of a test, and limits what a run spends |

A test says what it needs and the fixtures prepare it:

```ts
test.use({ funds: TEST_FUNDS["history/own-swap"], walletName: "keystore" });

test("the time left of an own swap appears, goes down and disappears", { tag: "@funds" }, async ({ widget }) => { ... });
```

- **`walletName`**: `keystore` (default), `bitget`, `coinbase`, `keplr`, `metamask`, `okx`, `phantom`, `tronlink` or `trust`.
- **`funds`**: declared in `src/needed-funds.ts` and checked before the test. If something is missing, the test is skipped.
- **`@funds`**: every test that broadcasts needs this tag. Without it, or outside `test:all`, the suite refuses to spend.

## Results

- **Failed**: something to look at. Traces and console errors are in the report; run it again with `E2E_VIDEO=1` for a video.
- **Skipped**: could not be checked, for example because the provider is not quoting the pair or an extension is not downloaded. The reasons are listed at the end of the run.

The run ends with a link per transaction, also in `test-results/links.md`: the SwapKit tracker for swaps, the explorer for the rest.

## Wallet mode (`bun run test:wallet-mode`)

Finds out which wallets have problems and on which chains. Nothing is signed or sent, except by `send`. It ends with a table per wallet, also in `test-results/wallet-mode.md` and attached to each test in the report. ➖ means it was not tested, for example because the test wallet has no funds there; the reason and the address to top up are below the table.

| Test | What it checks |
| --- | --- |
| `chains` | On every chain the widget offers for the wallet: it connects, the address belongs to the seed, the balance is the one the API gives, Receive shows that address, and Send is blocked for a wrong address or more than the balance. Where there are funds, a send also reaches the review with a fee that matches its network. Then refresh, reconnect after a reload and disconnect |
| `send` | Real sends with the keystore, OKX, Bitget, Coinbase, Trust, MetaMask, Keplr and TronLink, a few tokens, and Max with the keystore. Checks that the wallet's window shows the same amount, that the exact amount arrives at the right account, and that the fee paid is between a quarter of the one shown and 25% more. It notes when the wallet's window does not show the recipient. Run apart with `bun run test:wallet-mode:send` |
| `address-path` | The keystore wallet moves to the next account on one chain per family and gets the address of that path |

- **`send` spends real funds**: a whole run costs about 3 USD in fees, most of it for USDT on Tron. The first one costs more, because it opens accounts on Tron, XRP, Stellar and Hyperliquid. `E2E_CHAINS` and `-g` run a part.
- **It sends to the second account of the same seed**, so the arrival can be checked. Starknet sends to itself, and the TON accounts of the keystore and OKX send to each other when `E2E_ADDRESS_OKX_TON` is set. That address is trusted as written, so run `chains` first: it checks it against OKX. Max returns what it finds in the second account of Avalanche, Dogecoin and Solana.
- **After a failed send, look at the network first**: it may have gone out.
- **Phantom needs its own server.** Where that is blocked it cannot reach Ethereum and refuses Solana as unsafe, so both are left untested.
- **It bundles the widget first**, about 90 seconds. The dev server cannot be used: it drops Cardano, NEAR and TON from the keystore wallet.
- **One wallet**: `bun run test:wallet-mode -g "metamask works"`.
- **What is known not to work shows as ➖ and is not checked**:
  - MetaMask on the networks it does not have by default, such as Avalanche or Gnosis, until the widget can add them (API-4968).
  - TON with Trust, which does not support it.
  - The Avalanche and BNB fees with OKX, Trust, Bitget and Coinbase, and the Base one with the last two: the widget reads them from the network the wallet has active.
  - The Bitcoin fee with OKX, which the widget does not show.
- **Every wallet gets the test wallet**, so keep only small amounts in it. Each extension is imported once and every test starts from a copy of that browser profile. They are temporary folders with a random password: the copy is deleted when its test ends and the original at the end of the run at the latest. What a killed run leaves behind is deleted by the next one.

## Notes per test

- **`near-name`** spends about 0.01 NEAR per run and leaves another 0.01 in the name, which stays usable. The test wallet already owns `wallet-e2e-2026`. The registration is a real one, so it only runs with a name that nobody has yet: once registered, that test is skipped.
- **`history/own-swap`** sells 0.3 AVAX through whichever route gives a time estimate right now, for ETH, LTC or DOGE, and samples its row every second. The samples and the tracker answers are in `timeline.json`, in the report.
- **`sign`** signs in the widget and checks that its Verify screen accepts the signature, and refuses it for another message.

## Hardware wallets

`test:hardware` connects the widget to a Ledger and a Trezor on Ethereum and Bitcoin, signs a message, and prepares a payment that is rejected on the device after reading its amount and recipient. It sends nothing.

- **Setup**: Docker on Linux, and `bun run ledger:apps` once, which builds the Ledger apps from their source into `~/.swapkit-e2e/ledger-apps` (`E2E_LEDGER_APPS_DIR` changes it).
- **What is real**: the apps of Ledger, the firmware of Trezor, Trezor Suite and all our code. **What is not**: the USB connection of the Ledger, so check a real device by hand before a release that changes it.
- **Bitcoin payments** need a node, see "Own nodes".
- Trezor Suite warns that the device may be counterfeit, because it is a simulator.

## Extension versions

`src/extensions.ts` pins the version and sha256 of every extension. Tests only read the `.crx` files in `E2E_EXTENSIONS_DIR`: they never download, and they stop before the seed is used if a file is missing or does not match. Back up that folder: the store only serves the latest version, so an old one cannot be downloaded again.

To review updates, for example once a week:

1. `bun run extensions:check` lists the versions the store has.
2. `bun run extensions:download <name>` saves the new package next to the current one without running it. It checks the publisher's signature and prints the permission changes and the values to pin.
3. Change the pin and run the tests. Undo the pin if they fail.

## Adding coverage

- **What not to test**: whether the SDK signs, verifies or reads balances right belongs in the SDK's own tests. Here, only that it works through the widget with a real wallet.
- **A new flow**: a `*.e2e.ts` file in the folder of its feature. If it broadcasts, tag it `@funds` and check that the balance changed.
- **A new wallet**: pin it in `src/extensions.ts`, write its driver in `src/wallets/` and add it to `src/wallets/launch.ts`. Enter the seed with `pasteSecret`, never `fill`: Playwright traces and reports keep every typed value.
- **No simulated answers**: a test uses the real API, networks and balances, and is skipped when something is missing.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
