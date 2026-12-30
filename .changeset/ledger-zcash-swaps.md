---
"@swapkit/wallet-hardware": minor
---

Ledger can now sign Zcash swaps, not only plain transfers. It needs the Zcash app 3.12.0 or later, and an older one gets a message that explains how to update. Transactions with a memo, which the Zcash app can't sign, are refused with a clear message before the device is asked, and a signed transaction is only sent if it is exactly the one requested.
