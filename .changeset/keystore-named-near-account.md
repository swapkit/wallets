---
"@swapkit/wallets": minor
---

The keystore wallet can connect NEAR as a named account such as `alice.near` instead of the phrase's implicit account, when the phrase's key is a full-access key of that account: pass `{ nearAccountId }` as the fourth argument of `connectKeystore`, or `nearAccountId` to `createKeystoreWallet`. If the phrase does not control the account the whole connect fails with `toolbox_near_account_key_mismatch` instead of skipping NEAR. Needs the matching `@swapkit/toolboxes` release.
