# Real wallet E2E

Drives the widget playground like a user, with real wallets, real browser extensions and real funds. For now it only runs locally, never in GitHub Actions.

## Run

Settings are read from `tools/e2e/.env`, which git ignores, or from the environment.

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
```

Add part of a path to run less: `bun run test sign`, `bun run test:all history/own-swap`. `HEADED=1` shows the browser and `bun run report` opens the last report.

| Variable | Purpose |
| --- | --- |
| `E2E_SEED_PHRASE` | Test wallet seed |
| `E2E_KEYSTORE_JSON`, `E2E_KEYSTORE_PASSWORD` | Same wallet as an encrypted keystore |
| `SWAPKIT_WIDGET_ID`, `SWAPKIT_WIDGET_KEY` | Widget key from the SwapKit dashboard, used for balances, quotes and tracking. The dev API needs its own. `history`, `wallet-mode` and the tests that spend need it |
| `SWAPKIT_API_ENV=dev` | Uses the dev API |
| `E2E_MAX_SPEND_USD` | Most a run may swap in total, 50 by default |
| `E2E_NEAR_NAME` | A .near name of the test wallet, without `.near`, for `near-name`. If nobody has it, the test registers it for good |
| `E2E_VIDEO=1` | Records a video of each test, slowing each step down and holding each signing result for two seconds. |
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
| `tests/<feature>/` | The tests: `select`, `swap`, `history`, `send`, `sign`, `near-name`, `unshield` and `wallet-mode` |
| `src/fixtures.ts` | Prepares each test: its funds, its wallet and the widget |
| `src/ui/` | Drives the widget |
| `src/wallets/` | Launches and drives each wallet |
| `src/chains/` | What each chain needs apart: addresses, fees and links |
| `src/balances.ts` | Reads the balances through the SDK |
| `src/rpc.ts` | Gives your own nodes to the widget and to the suite |
| `src/needed-funds.ts` | What each test needs in the test wallet, also read by `funds:check` |
| `src/funding.ts`, `src/spending.ts` | Gets missing funds, and limits what a run spends |

A test says what it needs and the fixtures prepare it:

```ts
test.use({ funds: TEST_FUNDS["history/own-swap"], walletName: "keystore" });

test("the time left of an own swap appears, goes down and disappears", { tag: "@funds" }, async ({ widget }) => { ... });
```

- **`walletName`**: `keystore` (default), `bitget`, `eternl`, `keplr`, `lace`, `metamask`, `okx`, `phantom`, `tronlink` or `trust`.
- **`funds`**: declared in `src/needed-funds.ts` and checked before the test. If something is missing, the widget buys Aleo assets or NEAR with 0.3 AVAX (`E2E_SELL_AVAX`), and unshields the Aleo ones if they arrive shielded. An interrupted purchase is kept in `~/.swapkit-e2e` and continued by the next run. Other assets are not bought: the test is skipped.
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
| `send` | Real sends with Trust, Phantom, Keplr and TronLink. Run apart with `bun run test:wallet-mode:send` |
| `address-path` | The keystore wallet moves to the next account on one chain per family and gets the address of that path |

- **`send` spends real funds**: each wallet sends a few cents to itself, so a run only costs the fees. Tron does not allow that, so there it goes to the second account of the same seed. The suite does not buy what is missing.
- **Phantom needs its own server.** Where that is blocked it cannot reach Ethereum and refuses Solana as unsafe, so both are left untested.
- **It bundles the widget first**, about 90 seconds. The dev server cannot be used: it drops Cardano, NEAR and TON from the keystore wallet. To skip the build, serve `playgrounds/vite-lite/node_modules/.e2e-widget` with `vite preview` on port 5180.
- **It needs `SWAPKIT_WIDGET_ID` and `SWAPKIT_WIDGET_KEY`** for the balances.
- **One wallet**: `bun run test:wallet-mode -g "metamask works"`.
- **MetaMask is not checked on the networks it does not have by default**, such as Avalanche or Gnosis: they show as ➖ until the widget can add them (API-4968).
- **Every wallet gets the test wallet**, so keep only small amounts in it. Each extension is imported once and every test starts from a copy of that browser profile. They are temporary folders with a random password: the copy is deleted when its test ends and the original at the end of the run at the latest. What a killed run leaves behind is deleted by the next one.
- **Run at most two at a time**: with more, wallets answer late and tests fail for it.

## Tests that do not pass yet

They stay red until what they need is released or fixed, and then move to the main suite:

| Test | What it waits for |
| --- | --- |
| `select` | wallets PR 291 and sdk PR 587 |
| `sign/keystore` | wallets PR 320 and sdk PRs 588, 589, 590, 593 and 594 |
| `sign/sui` | wallets PR 321 and sdk PR 589 |
| `sign/cardano` | wallets PR 335 and sdk PR 593 |
| `near-name` | wallets PR 278 |
| `send/dogecoin` | sdk PR 595 |
| `send/aleo` | sdk PR 554 |
| `swap/aleo` | The network rejects the fee proof when it sends. sdk PR 554 updates the Aleo library, not tried with it yet |
| `swap/tron` | sdk PR 597 and wallets PR 336 |
| `unshield/aleo` | sdk PR 554 and wallets PR 329 |
| `wallet-mode/chains`, limited widget | The widget connects every chain of a wallet picked under "Detected" |
| `wallet-mode/chains`, Trust on TON | The extension does not support TON |
| `wallet-mode/chains`, Avalanche and BNB fees on OKX and Trust | The widget reads the fee from the network the wallet has active |
| `wallet-mode/chains`, Bitcoin fee on OKX | The widget does not show the fee, cause not known yet |
| `wallet-mode/send`, Phantom | Never run where Phantom's server answers |
| Everything with Bitget | The pinned version can no longer be downloaded |

## Notes per test

- **`history/own-swap`** sells 0.3 AVAX through whichever route gives a time estimate right now, for ETH, LTC or DOGE, and samples its row every second. The samples and the tracker answers are in `timeline.json`, in the report.
- **`sign/cardano` with Lace** needs a display, for example `xvfb-run -a bun run test sign/cardano`: its server sends no settings to a headless browser, and without them Lace refuses every site.
- **`sign`** signs in the widget and checks that its Verify screen accepts the signature, and refuses it for another message. That the format is right is tested in the SDK.
- **`sign`** has to run one test at a time, as it does by default: with the machine overloaded, Trust now and then never answers the site and MetaMask takes over a minute to unlock.
- **`near-name`** spends about 0.01 NEAR per run and leaves another 0.01 in the name, which stays usable. The test wallet already owns `wallet-e2e-2026`. The registration is a real one, so it only runs with a name that nobody has yet: once registered, that test is skipped.
- **`swap/tron`** sends the signed payment to the network just before the widget does, as some wallets do on their own, and spends 40 TRX. It does not prove how a real wallet that sends by itself behaves.
- **`unshield/aleo`** shields 0.5 ALEO first and takes about 20 minutes. If it fails after that, `E2E_ALEO_DELIVERY=<shielding transaction id>` reuses that ALEO.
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
- **A new asset for `funds`**: add it to `ASSETS` in `src/funding.ts`.

- **No simulated answers**: a test uses the real API, networks and balances, and is skipped when something is missing.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
