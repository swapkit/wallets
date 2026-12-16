---
"@swapkit/wallet-hardware": minor
---

Trezor runs on Trezor Connect 10. Approvals, PIN and passphrase now happen in Trezor Suite (desktop when it is running, Suite Web otherwise) instead of the old Connect popup. The `coreMode` setting accepts `auto`, `suite-desktop` or `suite-web`, and an optional `appIcon` is shown in Suite's permission prompt. The `popup`, `connectSrc`, `lazyLoad`, `transports`, `transportReconnect`, `pendingTransportEvent` and `interactionTimeout` settings are no longer used. When connecting a chain, Trezor Suite asks once for the permissions SwapKit needs on it (reading addresses and public keys, signing transactions and messages).
