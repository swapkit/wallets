---
"@swapkit/wallets": minor
---

WalletConnect shows a new QR code instead of silently waiting on an old pairing; reconnecting with the same networks still reuses the existing session. Approvals and swaps signed in the wallet after reconnecting are no longer left waiting in the app, and the wallet sees the real page address instead of swapkit.dev. `connectWithPairingFallback` and `getPreferredPairingTopic` are removed, and `WalletconnectLifecycleClient` now requires `off`.
