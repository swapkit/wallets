---
"@swapkit/wallet-hardware": patch
---

Messages signed with Trezor on Ethereum and other EVM chains now start with `0x`, like those of other wallets, so tools that check signatures accept them.
