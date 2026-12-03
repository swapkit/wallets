---
"@swapkit/wallet-extensions": minor
---

Bitget Wallet signs messages on Bitcoin, Solana and Tron, so NEAR limit orders placed from Bitget can be cancelled. The wallet declares the `message` signing capability on those chains and exposes `signMessage`: BIP-137 (base64, `ecdsa` signing) on Bitcoin, ed25519 (base58) on Solana and TIP-191 (`signMessageV2`, `0x` hex) on Tron, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it. Bitget also declares typed data signing on every EVM chain it supports, not only on twelve of them.
