---
"@swapkit/wallets": patch
"@swapkit/ui": patch
---

Tron requests over WalletConnect now follow the WalletConnect standard, and the widget only broadcasts the transaction it asked the wallet to sign. A Tron swap over WalletConnect that may have gone out now says so, and sends no longer offer "Try again" when the payment may have gone out. Error reports from the widget now include the name of the app connected through WalletConnect.
