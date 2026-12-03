---
"@swapkit/wallet-extensions": minor
---

TronLink signs messages on Tron, so NEAR limit orders placed from TronLink can be cancelled. The wallet declares the `message` signing capability and exposes `signMessage`, which uses TronLink's `signMessageV2` (TIP-191, `0x` hex) and checks the signature against the connected address before returning it. A TronLink version without `signMessageV2` connects without the capability.
