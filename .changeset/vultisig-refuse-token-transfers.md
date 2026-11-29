---
"@swapkit/wallet-extensions": patch
"@swapkit/wallets": patch
---

Vultisig on XRP, Cosmos and Kujira now refuses to transfer a token instead of asking the extension to send the chain's native coin. On these chains the request to Vultisig carries only an amount, which the extension reads as the native coin, so 1000 RLUSD on XRP would have been sent as 1000 XRP. Such a transfer now throws `wallet_vultisig_token_transfer_not_supported` (code 80401) before Vultisig is asked to sign. Native XRP, ATOM and KUJI transfers are unchanged. The error code is registered by the connector and by `@swapkit/wallets/register`, and it can also be imported as `@swapkit/wallet-extensions/vultisig/register`.
