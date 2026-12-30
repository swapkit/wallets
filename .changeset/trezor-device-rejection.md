---
"@swapkit/wallet-hardware": patch
---

Rejecting a transaction, a message or an address on a Trezor now fails with `core_transaction_user_rejected`, on every network. Any other failure, such as a closed window or a disconnection, keeps its error
