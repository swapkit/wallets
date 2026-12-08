---
"@swapkit/wallet-extensions": minor
---

OKX Wallet signs messages on Bitcoin, Solana and Tron, so NEAR limit orders placed from OKX can be cancelled. The wallet declares the `message` signing capability on those chains and exposes `signMessage`: BIP-137 (base64, OKX `ecdsa` signing) on Bitcoin, ed25519 (base58) on Solana and TIP-191 (`signMessageV2`, `0x` hex) on Tron, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it; a Taproot or nested SegWit account connects without it. On Tron, OKX writes the message length in characters instead of bytes, so only ASCII messages verify: any other message is refused before the wallet is asked.
