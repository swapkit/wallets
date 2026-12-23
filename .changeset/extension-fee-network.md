---
"@swapkit/wallet-extensions": patch
---

Bitget and OKX read EVM balances and fees from the network of the transfer. Before, they used the network the wallet had active, so a BNB Chain send could show an Ethereum fee and an Avalanche fee could not be estimated.
