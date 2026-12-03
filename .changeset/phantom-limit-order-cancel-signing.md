---
"@swapkit/wallet-extensions": minor
---

Phantom signs messages on Solana, so NEAR limit orders placed from Phantom can be cancelled. The wallet declares the `message` signing capability on Solana and exposes `signMessage`, which asks Phantom to sign the UTF-8 bytes of the message and returns the ed25519 signature in base58 after checking it against the connected address.
