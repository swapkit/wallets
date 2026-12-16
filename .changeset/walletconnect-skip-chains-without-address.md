---
"@swapkit/wallets": patch
---

WalletConnect only connects the chains the wallet actually shares an account for, so chains without an address no longer show up as connected. Connecting fails with `wallet_walletconnect_connection_not_established` when the wallet shares none of the requested chains.
