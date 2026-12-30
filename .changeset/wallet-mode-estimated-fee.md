---
"@swapkit/ui": patch
---

Sends on EVM networks now show the network fee as an estimate when the connected wallet sets the final one, as browser wallets do. The fee speed is no longer offered for those wallets, because they choose it themselves. When a fee can't be worked out at the moment of sending, the error now says that nothing was sent.
