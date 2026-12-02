# Real wallet E2E

Drives the widget playground like a user, with real browser extensions and real funds.

## Run locally

```bash
bun install && bun run build
cd tools/e2e
bunx playwright install chromium
E2E_SEED_PHRASE="..." SWAPKIT_API_KEY="..." bun run test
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

## Adding coverage

- A new wallet: add it to `src/extensions.ts` and write its driver in `src/wallets/` (import seed, unlock, approve).
- A new flow: add a `tests/*.e2e.ts` file that uses the `widget` fixture and checks the result on chain.

Keep amounts small and send funds back to the same seed so the wallet does not drain.
