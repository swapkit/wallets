---
"@swapkit/wallet-extensions": minor
"@swapkit/ui": minor
---

Eternl, Lace and any other CIP-30 wallet, and OKX, sign Cardano messages with `signData`, and the widget's "Sign message" screen offers it for them. `signMessage` returns the `{ key, signature }` pair of CIP-8, checked against the connected address and the text before it is returned. Wallets without `signData` do not offer it.
