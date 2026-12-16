---
"@swapkit/wallets": patch
---

WalletConnect now proposes every chain as optional, so wallets approve the chains they support instead of rejecting the connection, and only those chains show up as connected. A saved session is reused when it can sign on any requested chain, instead of showing a new QR code on every reconnect. Connecting fails with `wallet_walletconnect_connection_not_established`, and the session is closed, when the wallet approves none of the requested chains.
