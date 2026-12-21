# Real wallet E2E

Drives the widget playground like a user, with real browser extensions and real funds.

## Run locally

```bash
bun install && bun run build
cd tools/e2e
bunx playwright install chromium
E2E_SEED_PHRASE="..." SWAPKIT_API_KEY="..." bun run test   # swaps only
```

Add `HEADED=1` to watch the browser, and `bun run report` to open the last report.
The extensions are downloaded from the Chrome Web Store on first run and cached in `~/.cache/swapkit-e2e`.

| Variable | Purpose |
| --- | --- |
| `E2E_SEED_PHRASE` | Test wallet seed (local runs) |
| `E2E_KEYSTORE_JSON`, `E2E_KEYSTORE_PASSWORD` | Same wallet as an encrypted keystore (CI) |
| `SWAPKIT_API_KEY` | API key the widget uses for balances and quotes |
| `E2E_WIDGET_URL` | Test an already running widget instead of starting the playground |
| `E2E_ETH_RPC` | Ethereum RPC used to verify transactions on chain |

## Message signing (`bun run test:signing`)

`tests/*.signing.ts` connect a wallet in the widget's wallet mode, sign a fixed message, approve it in the extension, then check the signature with the widget's Verify screen and with the SDK verifiers. Nothing is broadcast and no API key is needed. These tests run in their own Playwright project, which the nightly workflow does not run yet, because they need unreleased code:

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

Merge conflicts you will hit:

- **SDK:** `packages/helpers/src/types/wallet.ts`, `packages/plugins/src/swapkit/limitOrder.ts` and `packages/qa/README.md`. Keep both sides, and declare `ChainMessageSignatures` with both Cardano and Ton.
- **Wallets:** `bun.lock` (take develop's version), and the Sui and TON PRs in `packages/wallet-extensions/src/helpers/messageSigning.ts` (keep both signers) and `onekey/index.ts` (`message: true` on both Sui and Ton).

`link-local-sdk.ts` edits `package.json` and `bun.lock`. Never commit them: `git checkout package.json bun.lock` undoes it. Re-run it after every SDK rebuild.

Wallet status on 2026-12-21:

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

`src/send.ts` drives the wallet-mode Send screen up to the confirmation dialog and can fake balances for any chain, for other send checks.

## Adding coverage

- A new wallet: add it to `src/extensions.ts` and write its driver in `src/wallets/` (import seed, unlock, approve connection, transaction and signature). Enter the seed with `pasteSecret`, never `fill`: Playwright traces and reports keep every typed value.
- A new flow: add a `tests/*.e2e.ts` file that uses the `widget` fixture and checks the result on chain.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
