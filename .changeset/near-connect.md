---
"@swapkit/sdk": major
"@swapkit/wallets": major
---

**`WalletOption.WALLET_SELECTOR` connects NEAR wallets through NEAR Connect.** NEAR Wallet Selector is deprecated and its repository is archived; NEAR points to NEAR Connect (`@hot-labs/near-connect`) instead. `connectWalletSelector` now opens the NEAR Connect wallet list, or reuses the wallet the user picked last time, and the widget labels the option "NEAR Connect". `@swapkit/wallets` no longer depends on `@near-wallet-selector/*` or `@near-js/*`.

To upgrade:

- `connectWalletSelector(chains, options)` takes NEAR Connect options (`NearConnectOptions`, for example `features`, `excludedWallets`, `walletConnect`, `footerBranding` or `cspNonce`) instead of Wallet Selector modules. Drop the `@near-wallet-selector/*` modules you passed in. The network is always mainnet.
- NEAR Connect runs each wallet's code in a sandboxed iframe, loaded from the NEAR Connect manifest. A site with a nonce-based Content Security Policy passes its nonce as `cspNonce`.
- NEAR Connect wallets sign and send in one step. `signAndBroadcastTransaction`, `transfer` and swaps work; `signTransaction` on the connected NEAR wallet rejects with `wallet_near_method_not_supported`.
