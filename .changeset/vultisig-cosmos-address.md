---
"@swapkit/wallet-extensions": patch
---

Vultisig on Cosmos and Kujira now connects with the account address as a string. Before, the connector kept the extension's `[address]` reply as the address, so the wallet address was an array. On a first connection it read an `address` field the reply does not have, so the address was undefined. The connector now accepts the current `[address]` reply and the bare address that extension builds before August 2025 returned, and throws `wallet_provider_not_found` when neither carries an address.
