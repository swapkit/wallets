---
"@swapkit/sdk": patch
"@swapkit/wallet-extensions": patch
"@swapkit/wallet-hardware": patch
"@swapkit/wallets": patch
---

The Cosmos and Cardano libraries now match the versions `@swapkit/toolboxes` 7 expects: `cosmjs-types` 0.11.0, `@stricahq/typhonjs` 3.1.0 and `@cosmjs/*` 0.39. Installing these packages next to the SwapKit SDK no longer pulls in a second copy of those libraries or of the SDK itself.
