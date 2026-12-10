---
"@swapkit/wallet-hardware": minor
---

Trezor signs messages on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash and Dash, so NEAR limit orders placed from a Trezor can be cancelled. The wallet now exposes `signMessage` (BIP-137, base64) and declares the `message` signing capability on those chains. Only legacy and native SegWit accounts get it; Taproot and nested SegWit accounts have no `signMessage`. The signature is checked against the connected address before it is returned (`toolbox_utxo_message_signing_failed`). Tron and Solana are not covered: Trezor Connect has no Tron message signing, and its Solana message signing signs a different envelope than the raw text.
