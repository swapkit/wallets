---
"@swapkit/wallet-extensions": minor
---

OKX, Bitget and OneKey can now sign messages from Bitcoin Taproot addresses (`bc1p…`), using BIP-322. Because of that, their users can also place limit orders that sell BTC from those addresses, where the provider supports it. Other Bitcoin addresses keep signing as before. Declining a Bitcoin message in Bitget is now reported as a rejection instead of a failure.
