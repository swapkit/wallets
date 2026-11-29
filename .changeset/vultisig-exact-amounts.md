---
"@swapkit/wallet-extensions": patch
---

Vultisig transfers, THORChain and Maya deposits, and UTXO swaps now ask the extension to sign the exact amount. Before, the base amount was converted to a JavaScript number, so amounts above 2^53 - 1 base units were rounded before signing. That is about 900,719 CACAO or DOT, or about 90 million units of an 8-decimal asset such as RUNE or DOGE. The amount is now sent as a decimal string, which is the type the extension declares. EVM and Solana were not affected.
