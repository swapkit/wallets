---
"@swapkit/wallet-hardware": minor
---

Trezor signs text messages from Zcash transparent addresses. Each signature is checked against the connected address before it is returned. Cancelling a message on the Trezor, on any network, is now reported as a rejection by the user instead of a signing failure.
