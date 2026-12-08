---
"@swapkit/wallet-extensions": minor
---

Bitget Wallet signs messages on Bitcoin and Solana, so NEAR limit orders placed from Bitget can be cancelled. The wallet declares the `message` signing capability on both chains and exposes `signMessage`: BIP-137 (base64, `ecdsa` signing) on Bitcoin and ed25519 (base58) on Solana, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it. Tron is left out: Bitget's `signMessageV2` refuses a plain text message and signs a hex one as text, so it cannot produce the signature a cancel needs. Bitget also declares typed data signing on every EVM chain it supports, not only on twelve of them.
