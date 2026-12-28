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

Add part of a path to run less: `bun run test sign`, `bun run test:all swap/aleo`. `HEADED=1` shows the browser and `bun run report` opens the last report.

| Variable | Purpose |
| --- | --- |
| `E2E_SEED_PHRASE` | Test wallet seed |
| `E2E_KEYSTORE_JSON`, `E2E_KEYSTORE_PASSWORD` | Same wallet as an encrypted keystore |
| `SWAPKIT_WIDGET_ID`, `SWAPKIT_WIDGET_KEY` | Widget key from the SwapKit dashboard, used for balances, quotes and tracking. The dev API needs its own. Only `select`, `history` and the tests that spend need it |
| `SWAPKIT_API_ENV=dev` | Uses the dev API |
| `E2E_MAX_SPEND_USD` | Most a run may swap in total, 50 by default |
| `E2E_NEAR_NAME` | A .near name of the test wallet, without `.near`, for `near-name`. If nobody has it, the test registers it for good |
| `E2E_VIDEO=1` | Keeps the video of the tests that pass too, slowing each step down and holding each signing result for two seconds. `near-name` shows a made-up balance |
| `E2E_RPC_<CHAIN>` | Your own node for a chain, by its SwapKit name: `E2E_RPC_ETH`, `E2E_RPC_AVAX`, `E2E_RPC_SOL`... See "Own nodes" |
| `E2E_BLOCKBOOK_<CHAIN>` | Your own Blockbook for `BTC`, `BCH`, `LTC`, `DOGE`, `DASH` or `ZEC`, the part before `/api/v2` |
| `E2E_WIDGET_URL` | Test an already running widget instead of starting the playground |
| `E2E_EXTENSIONS_DIR` | Folder with the extension packages, `~/.swapkit-e2e/extensions` by default |

### Own nodes

Public nodes block an address that asks too much, and the widget then shows no fee or fails to send. With your own, for example from QuickNode, the widget uses them first and the public ones as a fallback. The suite uses them for its own reads too.

- **Bitcoin and the other UTXO chains need `E2E_BLOCKBOOK_<CHAIN>`**, not an RPC: coins and fees come from Blockbook, or from Blockchair without it. The node has to serve the Blockbook REST API.
- **Extensions keep using their own nodes**, so what a wallet reads by itself is not affected.
- **The URLs hold your token** and end up in the traces of failed tests: do not share those reports.

## How it is organised

| Path | What it holds |
| --- | --- |
| `tests/<feature>/` | The tests: `select`, `swap`, `history`, `send`, `sign`, `near-name`, `unshield` and `wallet-mode` |
| `src/fixtures.ts` | Prepares each test: its funds, its wallet and the widget |
| `src/ui/` | Drives the widget |
| `src/wallets/` | Launches and drives each wallet |
| `src/chains/` | What each chain needs apart: addresses, simulated answers and links |
| `src/balances.ts` | Reads the balances from the SwapKit API, like the SDK |
| `src/rpc.ts` | Gives your own nodes to the widget and to the suite |
| `src/needed-funds.ts` | What each test needs in the test wallet, also read by `funds:check` |
| `src/funding.ts`, `src/spending.ts` | Gets missing funds, and limits what a run spends |

A test says what it needs and the fixtures prepare it:

```ts
test.use({ funds: TEST_FUNDS["swap/aleo"], walletName: "keystore" });

test("sells 70 ALEO for AVAX", { tag: "@funds" }, async ({ widget }) => { ... });
```

- **`walletName`**: `keystore` (default), `new-keystore` (a wallet nobody has used), `bitget`, `keplr`, `metamask`, `okx`, `phantom`, `tronlink` or `trust`.
- **`newSeed`**: imports a wallet nobody has used into the extension, instead of the test wallet.
- **`funds`**: declared in `src/needed-funds.ts` and checked before the test. If something is missing, the widget buys Aleo assets or NEAR with 0.3 AVAX (`E2E_SELL_AVAX`), and unshields the Aleo ones if they arrive shielded. An interrupted purchase is kept in `~/.swapkit-e2e` and continued by the next run. Other assets are not bought: the test is skipped.
- **`@funds`**: every test that broadcasts needs this tag. Without it, or outside `test:all`, the suite refuses to spend.

## Results

- **Failed**: something to look at. Traces, videos and console errors are in the report.
- **Skipped**: could not be checked, for example because the provider is not quoting the pair or an extension is not downloaded. The reasons are listed at the end of the run.

The run ends with a link per transaction, also in `test-results/links.md`: the SwapKit tracker for swaps, the explorer for the rest.

## Wallet mode (`bun run test:wallet-mode`)

Finds out which wallets have problems and on which chains. Nothing is signed or sent, except by `send`. It ends with a table per wallet, also in `test-results/wallet-mode.md`. ➖ means it was not tested, for example because the test wallet has no funds there; the reason and the address to top up are below the table.

| Test | What it checks |
| --- | --- |
| `chains` | With an unused wallet, on every chain the widget offers for it: it connects, the address belongs to the seed, the balance is the one the API gave, Receive shows that address, and Send is blocked for a wrong address or amount. Then refresh, reconnect after a reload and disconnect |
| `funded` | With the test wallet, on every chain where it has funds (the rest show as ➖): the balance is right, a send reaches the review with a fee that matches its network, and more than the balance is blocked |
| `send` | Real sends with Trust, Phantom, Keplr and TronLink. Run apart with `bun run test:wallet-mode:send` |
| `address-path` | The keystore wallet moves to the next account of each chain and gets the address of that path |

- **`send` spends real funds**, network fees and a few cents. Each wallet is new: the keystore lends it a small amount and it sends most of it back, so the test wallet's seed never enters those extensions. What it does not send back stays in a wallet nobody keeps, and so does the whole loan if the send fails. TronLink needs TRX in the test wallet, which the suite does not buy.
- **Phantom needs its own server.** Where that is blocked it cannot reach Ethereum and refuses Solana as unsafe, so both are left untested and nothing is lent.
- **It bundles the widget first**, about 90 seconds. The dev server cannot be used: it drops Cardano, NEAR and TON from the keystore wallet. To skip the build, serve `playgrounds/vite-lite/node_modules/.e2e-widget` with `vite preview` on port 5180.
- **It needs `SWAPKIT_WIDGET_ID` and `SWAPKIT_WIDGET_KEY`** for the balances. Only `funded` needs the test wallet.
- **One wallet**: `bun run test:wallet-mode -g "metamask works"`.
- **MetaMask is not checked on the networks it does not have by default**, such as Avalanche or Gnosis: they show as ➖ until the widget can add them (API-4968).
- **Only Bitget, OKX and the keystore get the test wallet.** The other extensions only ever see unused seeds. Their browser profile is a temporary folder with a random password: it is deleted when the test ends, and what a killed run leaves behind is deleted by the next one.
- **Run at most two at a time**: with more, wallets answer late and tests fail for it.

## Notes per test

- **`history/live-swap`** borrows somebody else's swap from Ethereum that THORChain is still streaming, so it needs no wallet or funds. It is skipped when there is none.
- **`history/own-swap`** sells 0.3 AVAX through whichever route gives a time estimate right now, for ETH, LTC or DOGE, and samples its row every second. The samples and the tracker answers are in `timeline.json`, in the report.
- **`sign/keystore`** creates a new wallet every time and talks to the real networks. That matters on TON and NEAR, where the chain only knows the key of a wallet once it has been used. Wallets already used there are not covered yet.
- **`sign`** signs in the widget and checks that its Verify screen accepts the signature, and refuses it for another message. That the format is right is tested in the SDK.
- **`sign/trust`** should run on its own: with the machine overloaded, Trust now and then approves the connection and never answers the site.
- **`send/aleo-fees`** serves fixed balances instead of the API, so it can check a wallet with less than 1 ALEO. It uses a new wallet and needs no credentials.
- **`near-name`** spends about 0.01 NEAR per run and leaves another 0.01 in the name, which stays usable. The test wallet already owns `wallet-e2e-2026`. Registering is also tested with simulated answers, which creates nothing.
- **`unshield/aleo`** shields 0.5 ALEO first and takes about 20 minutes. If it fails after that, `E2E_ALEO_DELIVERY=<shielding transaction id>` reuses that ALEO.

## Extension versions

`src/extensions.ts` pins the version and sha256 of every extension. Tests only read the `.crx` files in `E2E_EXTENSIONS_DIR`: they never download, and they stop before the seed is used if a file is missing or does not match. Back up that folder: the store only serves the latest version, so an old one cannot be downloaded again.

To review updates, for example once a week:

1. `bun run extensions:check` lists the versions the store has.
2. `bun run extensions:download <name>` saves the new package next to the current one without running it. It checks the publisher's signature and prints the permission changes and the values to pin.
3. Change the pin and run the tests with a throwaway wallet without funds first. Undo the pin if they fail.

## Adding coverage

- **What not to test**: whether the SDK signs, verifies or reads balances right belongs in the SDK's own tests. Here, only that it works through the widget with a real wallet.
- **A new flow**: a `*.e2e.ts` file in the folder of its feature. If it broadcasts, tag it `@funds` and check that the balance changed.
- **A new wallet**: pin it in `src/extensions.ts`, write its driver in `src/wallets/` and add it to `src/wallets/launch.ts`. Enter the seed with `pasteSecret`, never `fill`: Playwright traces and reports keep every typed value.
- **A new asset for `funds`**: add it to `ASSETS` in `src/funding.ts`.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
