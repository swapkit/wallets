# Real wallet E2E

Drives the widget playground like a user, with real browser extensions and real funds. For now it only runs locally, never in GitHub Actions.

## Run locally

```bash
bun install && bun run build
cd tools/e2e
bunx playwright install chromium
bun run extensions:download   # first time only
E2E_SEED_PHRASE="..." SWAPKIT_API_KEY="..." bun run test   # swaps only
```

Add `HEADED=1` to watch the browser, and `bun run report` to open the last report.

| Variable | Purpose |
| --- | --- |
| `E2E_SEED_PHRASE` | Test wallet seed (local runs) |
| `E2E_KEYSTORE_JSON`, `E2E_KEYSTORE_PASSWORD` | Same wallet as an encrypted keystore |
| `SWAPKIT_API_KEY` | API key the widget uses for balances and quotes |
| `E2E_WIDGET_URL` | Test an already running widget instead of starting the playground |
| `E2E_EXTENSIONS_DIR` | Folder with the extension packages, `~/.swapkit-e2e/extensions` by default |
| `E2E_ETH_RPC` | Ethereum RPC used to verify transactions on chain |

## Extension versions

`src/extensions.ts` pins the version and sha256 of every extension. Tests only read the `.crx` files in `E2E_EXTENSIONS_DIR`: they never download, and they stop before the seed is used if a file is missing or does not match. Back up that folder: the store only serves the latest version, so an old one cannot be downloaded again.

To review updates, for example once a week:

1. `bun run extensions:check` lists the versions the store has.
2. `bun run extensions:download <name>` saves the new package next to the current one without running it. It checks the publisher's signature and prints the permission changes and the values to pin.
3. Wait about two weeks. The signature does not help if the publisher itself is compromised, and bad releases are usually reported and pulled in that time.
4. Change the pin and run the tests with a throwaway wallet without funds first. Undo the pin if they fail.

## Message signing (`bun run test:signing`)

`tests/*.signing.ts` connect a wallet in the widget's wallet mode, sign a fixed message, approve it in the extension, then check the signature with the widget's Verify screen and with the SDK verifiers. Nothing is broadcast and no API key is needed. These tests run in their own Playwright project, separate from the swaps, because they need unreleased code:

- wallets PR 320 (`feature/verify-sui-ton-zcash-messages`): the Sign and Verify screens
- wallets PR 321 (`feature/API-4647-extension-wallets-sign-sui-messages`): Sui signing for Bitget, OKX and OneKey
- wallets PR 322 (`feature/API-4649-extension-wallets-sign-ton-messages`): TON signing for OneKey
- sdk PRs 588, 589, 590, 593 and 594: `feature/zcash-message-signing`, `feature/sui-limit-order-cancel-signature`, `feature/API-4649-ton-limit-order-cancel-signature`, `feature/cardano-cip8-limit-order-cancel` and `feature/near-limit-order-cancel-signature`

```bash
# 1. The SDK with the five branches merged, then built (never push this branch)
cd sdk && git fetch origin && git checkout -b local/signing origin/feature/zcash-message-signing
for b in sui-limit-order-cancel-signature API-4649-ton-limit-order-cancel-signature \
  cardano-cip8-limit-order-cancel near-limit-order-cancel-signature; do git merge --no-edit origin/feature/$b; done
bun install && bun run build:ci

# 2. This repo with the three wallets PRs merged (never push this branch)
cd ../wallets && git fetch origin && git checkout -b local/signing origin/feature/e2e-real-wallet-tests
git merge --no-edit origin/feature/verify-sui-ton-zcash-messages      # bun.lock conflicts: git checkout --theirs bun.lock
git merge --no-edit origin/feature/API-4647-extension-wallets-sign-sui-messages
git merge --no-edit origin/feature/API-4649-extension-wallets-sign-ton-messages
bun tools/e2e/link-local-sdk.ts ../sdk   # packs the SDK packages and points every @swapkit/* dependency at them
bun run build

# 3. Run
cd tools/e2e && E2E_SEED_PHRASE="..." bun run test:signing
```

`tests/keystore.signing.ts` covers the five SDK PRs (Zcash, Sui, TON, Cardano and NEAR) with the keystore wallet built into the widget. It needs no extension, seed or funds, only the SDK branches and wallets PR 320. Run it alone with `bun run test:signing keystore`.

Every run creates a new wallet and talks to the real networks. That matters on TON and NEAR, where the chain only knows the key of a wallet once it has been used. Wallets that were already used there are not covered yet: that needs a wallet with a past transaction on both. The test depends on the public TON and NEAR nodes, so a node outage fails it.

Merge conflicts you will hit:

- **SDK:** `packages/helpers/src/types/wallet.ts`, `packages/plugins/src/swapkit/limitOrder.ts` and `packages/qa/README.md`. Keep both sides, and declare `ChainMessageSignatures` with both Cardano and Ton.
- **Wallets:** `bun.lock` (take develop's version), and the Sui and TON PRs in `packages/wallet-extensions/src/helpers/messageSigning.ts` (keep both signers) and `onekey/index.ts` (`message: true` on both Sui and Ton).

`link-local-sdk.ts` edits `package.json` and `bun.lock`. Never commit them: `git checkout package.json bun.lock` undoes it. Re-run it after every SDK rebuild.

Wallet status on 2026-12-22:

- **Pass:** keystore on Zcash, Sui, TON, Cardano and NEAR.
- **Pass:** Bitget on Solana and Sui, OKX on Sui.
- **OneKey fails at Connect** (Sui and TON) where its backend (`*.onekeycn.com`) is unreachable: it shows "No account" and Approve stays disabled.

## Keystore wallet and Aleo fees (`bun run test:aleo`)

`tests/*.aleo.ts` connect the keystore wallet built into the widget (no extension): the `keystore-fixtures` test uploads the keystore file and types its password, or wraps `E2E_SEED_PHRASE` into a keystore. They check the Aleo send fees from sdk PR 554 (0.005 ALEO native, 0.006 ALEO token) and that sending the whole balance is stopped before signing. The Aleo balances are served by the test, so no ALEO is needed, nothing is broadcast and no API key is needed. Traces are off for this project so the password is never recorded.

```bash
cd ../sdk && git checkout fix/aleo-fee-estimation && bun install && bun run build:ci
cd ../wallets && git checkout feature/e2e-real-wallet-tests
bun install && bun tools/e2e/link-local-sdk.ts ../sdk && bun run build
cd tools/e2e && E2E_KEYSTORE_JSON="$(cat keystore.json)" E2E_KEYSTORE_PASSWORD="..." bun run test:aleo
```

### With real transactions (`bun run test:aleo:live`)

Same SDK link and keystore as above, plus `SWAPKIT_API_KEY`. `SWAPKIT_API_ENV=dev` switches to the dev API. **This spends real funds.**

| Test | What it does | Cost |
| --- | --- | --- |
| `aleo.setup.ts` | Runs first; leaves at least 2 public ALEO in the wallet | A swap, only when short |
| `keystore-send` | Sends the whole balance minus the fee, and USDCX, to the same wallet | Network fees |
| `keystore-sell` | Sells 70 ALEO for AVAX | Swap fees |
| `keystore-unshield` | Shields 0.5 ALEO, then unshields it from the widget. About 17 minutes | 0.02 ALEO |

Every test gets its own funds through the widget: `ensureFunds` in `src/funding.ts` reads the balance from the network and, if it is short, swaps 0.3 AVAX for what is missing (`E2E_SELL_AVAX`). It refuses to spend more than `E2E_MAX_SPEND_USD` (3 by default) or without a price, and keeps the swap in `~/.swapkit-e2e` until the funds are usable, so an interrupted run continues instead of buying again.

To run one test, add its name: `bun run test:aleo:live keystore-send`.

Until they are released, the unshield test needs the widget change in `fix/aleo-unshield-fee-reserve`: `git cherry-pick --no-commit origin/fix/aleo-unshield-fee-reserve`. If it fails after shielding, run it again with `E2E_ALEO_DELIVERY=<shielding transaction id>` to use that ALEO instead of shielding more.

`src/send.ts` drives the wallet-mode Send screen and can fake balances for any chain, for other send checks.

## Links to every transaction

Each run ends with a link per transaction, also saved in `test-results/links.md` and even when a test fails: the SwapKit tracker for swaps, the chain's explorer for everything else. `Widget.swap` reports its swaps by itself; a new flow that only sends a transaction calls `reportTransaction` from `src/links.ts`.

## Adding coverage

- A new wallet: pin it in `src/extensions.ts` and write its driver in `src/wallets/` (import seed, unlock, approve connection, transaction and signature). Enter the seed with `pasteSecret`, never `fill`: Playwright traces and reports keep every typed value.
- A new flow: add a `tests/*.e2e.ts` file that uses the `widget` fixture and checks the result on chain.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
