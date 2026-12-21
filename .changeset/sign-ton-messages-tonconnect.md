---
"@swapkit/wallet-extensions": minor
"@swapkit/wallets": minor
"@swapkit/ui": minor
---

OneKey and TON Connect wallets sign TON messages with TON Connect `signData` (text) when the wallet advertises it, and the widget's "Sign message" screen offers it for them. Each signature is checked against the connected address before it is returned. Bitget and OKX do not support TON message signing in their TON Connect bridge, so they still do not offer it.
