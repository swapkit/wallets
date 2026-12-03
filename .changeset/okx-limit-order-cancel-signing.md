---
"@swapkit/wallet-extensions": minor
---

OKX Wallet signs messages on Bitcoin and Solana, so NEAR limit orders placed from OKX can be cancelled. The wallet declares the `message` signing capability on both chains and exposes `signMessage`: BIP-137 (base64, OKX `ecdsa` signing) on Bitcoin and ed25519 (base58) on Solana, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it; a Taproot or nested SegWit account connects without it. Tron is left out because OKX does not offer TronWeb's `signMessageV2`.
