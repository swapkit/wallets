---
"@swapkit/ui": minor
---

Sign and verify messages from Zcash, Sui, TON, Cardano and NEAR addresses in the wallet's More menu. Verifying works for any wallet, except Sui accounts that use zkLogin, multisig or passkeys; signing on TON, Cardano and NEAR is offered on the keystore only for now. TON, Cardano and NEAR signatures need extra fields the wallet returns with them (domain and timestamp, plus the wallet state init on a TON wallet that was never used; public key; or public key, nonce and recipient), shown after signing and asked for when verifying. NEAR signatures made with a callback URL and Cardano ones with a hashed payload are reported as invalid.
