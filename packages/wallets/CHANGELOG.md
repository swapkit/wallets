# @swapkit-dev/wallets

## 7.2.0

### Minor Changes

- [#330](https://github.com/swapkit/wallets/pull/330) [`b28432b`](https://github.com/swapkit/wallets/commit/b28432bf3e3c50d0520f152190b4f492f2841a28) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - MetaMask signs text messages on Solana, so its users can also place and cancel NEAR limit orders from there. Each signature is checked against the connected address before it is returned
- [#334](https://github.com/swapkit/wallets/pull/334) [`159bc83`](https://github.com/swapkit/wallets/commit/159bc837d80bfe435749c56a8c38bd8072d67788) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Tron signing requests over WalletConnect now follow the WalletConnect standard. The app only broadcasts the transaction it asked the wallet to sign.
- [#342](https://github.com/swapkit/wallets/pull/342) [`c820350`](https://github.com/swapkit/wallets/commit/c8203506477f8d6f40dbe744bc7844774afb7c4a) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX, Bitget and OneKey can now sign messages from Bitcoin Taproot addresses (`bc1p…`), using BIP-322. Because of that, their users can also place limit orders that sell BTC from those addresses, where the provider supports it. Other Bitcoin addresses keep signing as before. Declining a Bitcoin message in Bitget is now reported as a rejection instead of a failure. (via @swapkit/wallet-extensions@5.2.0)
- [#331](https://github.com/swapkit/wallets/pull/331) [`fb06589`](https://github.com/swapkit/wallets/commit/fb06589358867790213410bda10f51cd8a9764d2) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trust Wallet can now sign messages on Solana and Tron, so its users can also place and cancel limit orders from those networks. Bitcoin is left out because Trust Wallet does not support it there. (via @swapkit/wallet-extensions@5.2.0)
- [#346](https://github.com/swapkit/wallets/pull/346) [`748cb8e`](https://github.com/swapkit/wallets/commit/748cb8e6a68ece6c6736f0a0ee960c73156147fb) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Messages signed with Trezor on Ethereum and other EVM chains now start with `0x`, like those of other wallets, so tools that check signatures accept them. (via @swapkit/wallet-hardware@7.1.1)

## 7.1.1

### Patch Changes

- [#311](https://github.com/swapkit/wallets/pull/311) [`4db6764`](https://github.com/swapkit/wallets/commit/4db67645ba4a12b78380f47b30bf08bedaa5e9e9) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OneKey can now sign messages on Bitcoin, Solana and Tron, so its users can cancel limit orders on those chains (via @swapkit/wallet-extensions@5.1.0)
- [#309](https://github.com/swapkit/wallets/pull/309) [`f11f759`](https://github.com/swapkit/wallets/commit/f11f7596b90e0ef0b45dbb8ef722d24fc0dc8809) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trust Wallet connects when every chain is selected: TON, which neither the extension nor the mobile app could connect, is no longer offered, and a chain that fails to connect no longer fails the whole connection (via @swapkit/wallet-extensions@5.1.0)
- [#265](https://github.com/swapkit/wallets/pull/265) [`3978812`](https://github.com/swapkit/wallets/commit/39788128238e9b13806a6e92263c05db2491048e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor runs on Trezor Connect 10. Approvals, PIN and passphrase now happen in Trezor Suite (desktop when it is running, Suite Web otherwise) instead of the old Connect popup. The `coreMode` setting accepts `auto`, `suite-desktop` or `suite-web`, and Suite's permission prompt shows an `appIcon`, which defaults to the SwapKit emblem. The `popup`, `connectSrc`, `lazyLoad`, `transports`, `transportReconnect`, `pendingTransportEvent` and `interactionTimeout` settings are no longer used. (via @swapkit/wallet-hardware@7.1.0)
- [#317](https://github.com/swapkit/wallets/pull/317) [`4304535`](https://github.com/swapkit/wallets/commit/4304535bf271cb8dfbc82bf62b7ce861dcfd781b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor no longer offers Dash. Trezor Connect 10 removed the coin, so connecting it failed with "Coin not found". (via @swapkit/wallet-hardware@7.1.0)

## 7.1.0

### Minor Changes

- [#266](https://github.com/swapkit/wallets/pull/266) [`304bb46`](https://github.com/swapkit/wallets/commit/304bb4622b2c5c6c70928c307eb438bd621b350b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - WalletConnect shows a new QR code instead of silently waiting on an old pairing; reconnecting with the same networks still reuses the existing session. Approvals and swaps signed in the wallet after reconnecting are no longer left waiting in the app, and the wallet sees the real page address instead of swapkit.dev. `connectWithPairingFallback` and `getPreferredPairingTopic` are removed, and `WalletconnectLifecycleClient` now requires `off`.
- [#258](https://github.com/swapkit/wallets/pull/258) [`1f5152b`](https://github.com/swapkit/wallets/commit/1f5152bdd332838bec192bd154e4ffd7db43cf12) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - WalletConnect signs EIP-712 typed data on its EVM chains with `eth_signTypedData_v4`, so it can place and cancel NEAR limit orders there. A chain declares `typedData` only when the session granted that method, and the signature is refused unless it recovers to the connected address, so smart contract wallets such as Safe are not supported.
- [#280](https://github.com/swapkit/wallets/pull/280) [`a80e586`](https://github.com/swapkit/wallets/commit/a80e5864195cccff59cb574361c8aaf4925a7c3c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The keystore wallet at `@swapkit/wallets/keystore` is now the one published as `@swapkit/wallet-keystore`, so both always behave the same. It gains the option to connect a named NEAR account such as `alice.near`.
- [#294](https://github.com/swapkit/wallets/pull/294) [`5f52380`](https://github.com/swapkit/wallets/commit/5f523804b6ae80d8d625657e782af94c0e90f63c) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:
- [#299](https://github.com/swapkit/wallets/pull/299) [`6a3266b`](https://github.com/swapkit/wallets/commit/6a3266b1a4cf3e2537e79b38f03672c277a6e487) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Fix WalletConnect reconnection failing when the saved session also covers chains from other networks.
- [#300](https://github.com/swapkit/wallets/pull/300) [`e181594`](https://github.com/swapkit/wallets/commit/e1815947c23dbf96d59f9019d114a8039111eda9) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - WalletConnect now proposes every chain as optional, so wallets approve the chains they support instead of rejecting the connection, and only those chains show up as connected. A saved session is reused when it can sign on any requested chain, instead of showing a new QR code on every reconnect. Connecting fails with `wallet_walletconnect_connection_not_established`, and the session is closed, when the wallet approves none of the requested chains.
- [#295](https://github.com/swapkit/wallets/pull/295) [`6bfca31`](https://github.com/swapkit/wallets/commit/6bfca315855c3e81a807c6c425ac6594fdc61f2a) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Align the Aptos SDK version with the one required by SwapKit toolboxes. (via @swapkit/wallet-extensions@5.0.2)
- [#282](https://github.com/swapkit/wallets/pull/282) [`8bd0948`](https://github.com/swapkit/wallets/commit/8bd094835b9209fb28473c49c61780c99e856194) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger Zcash signing accepts transactions built for the NU8 network upgrade. (via @swapkit/wallet-hardware@7.0.2)

## 7.0.1

### Patch Changes

- [#271](https://github.com/swapkit/wallets/pull/271) [`c8f0938`](https://github.com/swapkit/wallets/commit/c8f0938eb80599568c2d8ab4cd32cba3d8e98b2e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Cosmos and Cardano libraries now match the versions `@swapkit/toolboxes` 7 expects: `cosmjs-types` 0.11.0, `@stricahq/typhonjs` 3.1.0 and `@cosmjs/*` 0.39. Installing these packages next to the SwapKit SDK no longer pulls in a second copy of those libraries or of the SDK itself.

- Updated dependencies [[`c8f0938`](https://github.com/swapkit/wallets/commit/c8f0938eb80599568c2d8ab4cd32cba3d8e98b2e)]:
  - @swapkit/wallet-extensions@5.0.1
  - @swapkit/wallet-hardware@7.0.1

## 7.0.0

### Major Changes

- [#238](https://github.com/swapkit/wallets/pull/238) [`b513d40`](https://github.com/swapkit/wallets/commit/b513d408121085705c0d078433953b7b6c2611ad) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **NEAR wallets now come from the `near-api-js` 7 toolbox of `@swapkit/toolboxes` 7.** The NEAR wallets these packages connect (Wallet Selector, WalletConnect and the keystore in `@swapkit/wallets`, Ledger in `@swapkit/wallet-hardware`, OneKey in `@swapkit/wallet-extensions`) take and return `near-api-js` 7 transactions, signed transactions and public keys instead of `@near-js/*` 2.x ones. `@swapkit/sdk` bundles these wallets and moves to `@swapkit/core` 6, `@swapkit/plugins` 6, `@swapkit/server` 7 and `@swapkit/wallet-keystore` 7. The `@swapkit/toolboxes` 7 and `@swapkit/plugins` 6 release notes list the NEAR toolbox changes.
- [#238](https://github.com/swapkit/wallets/pull/238) [`b513d40`](https://github.com/swapkit/wallets/commit/b513d408121085705c0d078433953b7b6c2611ad) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Update SwapKit SDK dependencies:
- [#257](https://github.com/swapkit/wallets/pull/257) [`6118e00`](https://github.com/swapkit/wallets/commit/6118e00b4faeb611e38fea1caf6e8153f687df75) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Bitget Wallet signs messages on Bitcoin and Solana, so NEAR limit orders placed from Bitget can be cancelled. The wallet declares the `message` signing capability on both chains and exposes `signMessage`: BIP-137 (base64, `ecdsa` signing) on Bitcoin and ed25519 (base58) on Solana, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it. Tron is left out: Bitget's `signMessageV2` refuses a plain text message and signs a hex one as text, so it cannot produce the signature a cancel needs. Bitget also declares typed data signing on every EVM chain it supports, not only on twelve of them. (via @swapkit/wallet-extensions@5.0.0)
- [#256](https://github.com/swapkit/wallets/pull/256) [`3dedfc0`](https://github.com/swapkit/wallets/commit/3dedfc098708cff8f5e9066785cf3d6a1b0da69a) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet signs messages on Bitcoin, Solana and Tron, so NEAR limit orders placed from OKX can be cancelled. The wallet declares the `message` signing capability on those chains and exposes `signMessage`: BIP-137 (base64, OKX `ecdsa` signing) on Bitcoin, ed25519 (base58) on Solana and TIP-191 (`signMessageV2`, `0x` hex) on Tron, each checked against the connected address before it is returned. On Bitcoin only legacy and native SegWit addresses get it; a Taproot or nested SegWit account connects without it. On Tron, OKX writes the message length in characters instead of bytes, so only ASCII messages verify: any other message is refused before the wallet is asked. (via @swapkit/wallet-extensions@5.0.0)
- [#255](https://github.com/swapkit/wallets/pull/255) [`37dd499`](https://github.com/swapkit/wallets/commit/37dd4990123aae978f8ff2b10f7b6c2a0bd79c9f) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Phantom signs messages on Solana, so NEAR limit orders placed from Phantom can be cancelled. The wallet declares the `message` signing capability on Solana and exposes `signMessage`, which asks Phantom to sign the UTF-8 bytes of the message and returns the ed25519 signature in base58 after checking it against the connected address. (via @swapkit/wallet-extensions@5.0.0)
- [#254](https://github.com/swapkit/wallets/pull/254) [`3f4bd11`](https://github.com/swapkit/wallets/commit/3f4bd114a4fb38bdb169d7f28eabedf9db925670) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TronLink signs messages on Tron, so NEAR limit orders placed from TronLink can be cancelled. The wallet declares the `message` signing capability and exposes `signMessage`, which uses TronLink's `signMessageV2` (TIP-191, `0x` hex) and checks the signature against the connected address before returning it. Signatures from Ledger accounts, which TronLink returns with a recovery byte of 00 or 01, are returned with the usual 1b or 1c. A TronLink version without `signMessageV2` connects without the capability. (via @swapkit/wallet-extensions@5.0.0)
- [#263](https://github.com/swapkit/wallets/pull/263) [`4ced72b`](https://github.com/swapkit/wallets/commit/4ced72ba9b8beaf6a1fdc7396a50158e9116de00) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trust Wallet connects from its mobile app browser: networks the wallet does not offer there are left out instead of failing the whole connection, and Tron and TON connect when the app provides them. Bitget, OKX, OneKey and Trust Wallet refuse a TON transaction without messages before asking the wallet. (via @swapkit/wallet-extensions@5.0.0)
- [#262](https://github.com/swapkit/wallets/pull/262) [`27bf503`](https://github.com/swapkit/wallets/commit/27bf503c3c0c9deba2b9a7712e0b5a523fda7ba9) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet can send Bitcoin from nested SegWit (3...) addresses instead of failing with "inputType: sh without redeemScript" (via @swapkit/wallet-extensions@5.0.0)
- [#252](https://github.com/swapkit/wallets/pull/252) [`4f773a3`](https://github.com/swapkit/wallets/commit/4f773a3854b6fa16e2a71bac3e3df1110ca85362) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger signs messages on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash, Dash and Tron, so NEAR limit orders placed from a Ledger can be cancelled. The wallet now exposes `signMessage` and declares the `message` signing capability on those chains: BIP-137 (base64) on the Bitcoin family and TIP-191 (`0x` hex, as TronWeb `signMessageV2`) on Tron. Every signature is checked against the connected address before it is returned (`wallet_ledger_invalid_signature`). On the Bitcoin family only legacy and native SegWit addresses declare the capability; a Taproot or nested SegWit account has no `signMessage`, since the Ledger apps cannot sign BIP-322. The devices show a hash of the message rather than its text (the Bitcoin app shows the text when it is short enough), and the Tron app must have "Blind signing" enabled in its settings: when it is off, signing fails with `wallet_ledger_signing_error` and a message that says so. The clients' `signMessage` asks for the `sign-personal-message` interaction through `onDeviceActionState`. (via @swapkit/wallet-hardware@7.0.0)
- [#259](https://github.com/swapkit/wallets/pull/259) [`a0a6f80`](https://github.com/swapkit/wallets/commit/a0a6f802ac96c5a5cafadc23586c26eb4b12b5f7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor signs messages on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash and Dash, so NEAR limit orders placed from a Trezor can be cancelled. The wallet now exposes `signMessage` (BIP-137, base64) and declares the `message` signing capability on those chains. Only legacy and native SegWit accounts get it; Taproot and nested SegWit accounts have no `signMessage`. The signature is checked against the connected address before it is returned (`toolbox_utxo_message_signing_failed`). Tron and Solana are not covered: Trezor Connect has no Tron message signing, and its Solana message signing signs a different envelope than the raw text. (via @swapkit/wallet-hardware@7.0.0)

## 6.4.1

### Patch Changes

- [#253](https://github.com/swapkit/wallets/pull/253) [`7395dff`](https://github.com/swapkit/wallets/commit/7395dff6cdac88b0796894cd2c9756f51a9b9c29) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Keystore wallets can sign messages on every chain the SDK supports, including Taproot Bitcoin addresses
- [#260](https://github.com/swapkit/wallets/pull/260) [`c399da2`](https://github.com/swapkit/wallets/commit/c399da2fe31d970d0afd3f32ec901f47f0b83eac) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - MetaMask connects the chains whose RPC responds and leaves out the ones that are down, instead of failing the whole connection when a single chain's RPC is unreachable
- [#253](https://github.com/swapkit/wallets/pull/253) [`7395dff`](https://github.com/swapkit/wallets/commit/7395dff6cdac88b0796894cd2c9756f51a9b9c29) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:
- [#247](https://github.com/swapkit/wallets/pull/247) [`5f18f8e`](https://github.com/swapkit/wallets/commit/5f18f8e514b26603b5b5500d6cf053ea37b88bdb) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Vultisig on XRP, Cosmos and Kujira now refuses to transfer a token instead of asking the extension to send the chain's native coin. On these chains the request to Vultisig carries only an amount, which the extension reads as the native coin, so 1000 RLUSD on XRP would have been sent as 1000 XRP. Such a transfer now throws `wallet_vultisig_token_transfer_not_supported` (code 80401) before Vultisig is asked to sign. Native XRP, ATOM and KUJI transfers are unchanged. The error code is registered by the connector and by `@swapkit/wallets/register`, and it can also be imported as `@swapkit/wallet-extensions/vultisig/register`.
- [#204](https://github.com/swapkit/wallets/pull/204) [`16a2136`](https://github.com/swapkit/wallets/commit/16a2136bd417a634442920941b038cb97923a5e1) Thanks [@ice-chillios](https://github.com/ice-chillios)! - KeepKey Cosmos (ATOM) transfers now pay the toolbox fee for the chosen fee option (Fast when none is given), or the given `feeRate`, instead of a fixed 500 uatom that the Cosmos Hub rejects as below its minimum gas price of 0.005 uatom. Connecting a KeepKey also no longer writes into the SDK's shared default Cosmos fee, which lowered the fee of every other Cosmos wallet in the app on SDK releases with a higher default. (via @swapkit/wallet-hardware@6.3.3)
- [#250](https://github.com/swapkit/wallets/pull/250) [`bc3eab2`](https://github.com/swapkit/wallets/commit/bc3eab2c93448fcdf33e02778bab4f5503cba234) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trust Wallet extension connects and signs on Bitcoin, Solana and Tron. TON is no longer offered for it, because the extension only supports TON through TON Connect; the unused `TrustWalletTonProvider` type is removed. (via @swapkit/wallet-extensions@4.11.0)
- [#249](https://github.com/swapkit/wallets/pull/249) [`d23d661`](https://github.com/swapkit/wallets/commit/d23d66171a17101ad1638e95e9d4ad52847565b6) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trust Wallet extension connects on a site it has not approved yet instead of failing with "request already pending" (via @swapkit/wallet-extensions@4.11.0)
- [#245](https://github.com/swapkit/wallets/pull/245) [`8841789`](https://github.com/swapkit/wallets/commit/88417890ef152e92e88efa28fcb21537159b7a25) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Vultisig on Cosmos and Kujira now connects with the account address as a string. Before, the connector kept the extension's `[address]` reply as the address, so the wallet address was an array. On a first connection it read an `address` field the reply does not have, so the address was undefined. The connector now accepts the current `[address]` reply and the bare address that extension builds before August 2025 returned, and throws `wallet_provider_not_found` when neither carries an address. (via @swapkit/wallet-extensions@4.11.0)
- [#248](https://github.com/swapkit/wallets/pull/248) [`c3c974b`](https://github.com/swapkit/wallets/commit/c3c974ba6e9df80651e5daea6b829c5f76007128) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Vultisig transfers, THORChain and Maya deposits, and UTXO swaps now ask the extension to sign the exact amount. Before, the base amount was converted to a JavaScript number, so amounts above 2^53 - 1 base units were rounded before signing. That is about 900,719 CACAO or DOT, or about 90 million units of an 8-decimal asset such as RUNE or DOGE. The amount is now sent as a decimal string, which is the type the extension declares. EVM and Solana were not affected. (via @swapkit/wallet-extensions@4.11.0)

## 6.4.0

### Minor Changes

- [#234](https://github.com/swapkit/wallets/pull/234) [`0be5037`](https://github.com/swapkit/wallets/commit/0be5037635a7b22b654ecd042c8b93b78e065ad1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The keystore wallet can connect Quantus (QTC) with either of its signature schemes, ML-DSA-87 or ML-DSA-65. It now matches the SDK keystore: an empty phrase, an invalid wallet index or a malformed derivation entry fails the connect with a clear error, and a UTXO script type a chain cannot encode is rejected before any chain connects.
- [#234](https://github.com/swapkit/wallets/pull/234) [`0be5037`](https://github.com/swapkit/wallets/commit/0be5037635a7b22b654ecd042c8b93b78e065ad1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:
- [#237](https://github.com/swapkit/wallets/pull/237) [`7c3a437`](https://github.com/swapkit/wallets/commit/7c3a4379fa5face6487f9b40fdb22303218bf715) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - KeepKey XRP sends now carry the destination tag passed to `transfer`. Before, the tag was dropped and every payment went out with tag 0, so a deposit to an exchange was not credited. (via @swapkit/wallet-hardware@6.3.2)

## 6.3.0

### Minor Changes

- [#226](https://github.com/swapkit/wallets/pull/226) [`9fcbd70`](https://github.com/swapkit/wallets/commit/9fcbd70282d11f94dc33967e98711450134fe383) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Bitget Wallet now connects Sui, TON and XRP, and every EVM chain it lists. Chains are connected one at a time, so a chain missing in the wallet is skipped instead of failing the whole connection. Cosmos is no longer offered with Bitget for now: the wallet refuses the Cosmos Hub connection request. Solana, Tron and XRP transactions are checked against what was requested before they are sent, so a transaction the wallet altered is rejected.
- [#224](https://github.com/swapkit/wallets/pull/224) [`43b5a90`](https://github.com/swapkit/wallets/commit/43b5a90c0b56e62c0575a941f8dc04ba21e705ba) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Cardano browser wallets that follow CIP-30 (Lace, Eternl, Vespr, Yoroi, Typhon and others) can now connect, send and swap. `getCardanoWallets()` lists the wallets injected in the page and `connectCardano(chains, walletKey)` connects the chosen one under the new `WalletOption.CIP30`. Mainnet only; message signing is not available yet.
- [#190](https://github.com/swapkit/wallets/pull/190) [`a74f087`](https://github.com/swapkit/wallets/commit/a74f08759992982d590ae7bf53b2c42993df1571) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet now connects Sui. OKX does not inject a Sui provider on `window`, so it is found through the Wallet Standard as "OKX Wallet".
- [#222](https://github.com/swapkit/wallets/pull/222) [`2b5bd20`](https://github.com/swapkit/wallets/commit/2b5bd207fd816a18e9fab13d0b899f58ce4a1d53) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:
- [#217](https://github.com/swapkit/wallets/pull/217) [`ae15331`](https://github.com/swapkit/wallets/commit/ae153315ab521da10aa33478d91f0fba5b4fbb43) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OneKey now connects Sui on mainnet. A Sui signature from OneKey is rejected if it covers a different transaction than the one requested. (via @swapkit/wallet-extensions@4.10.0)
- [#231](https://github.com/swapkit/wallets/pull/231) [`a76b6a6`](https://github.com/swapkit/wallets/commit/a76b6a60bc4dc936711098ce80760804686a0264) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - KeepKey on Cosmos and XRP, and OKX Wallet on Cosmos, now reject a transfer of a token they cannot send instead of sending the chain's native coin in its place. The error is thrown before the device or the wallet is asked to sign. (via @swapkit/wallet-extensions@4.10.0)

## 6.2.0

### Minor Changes

- [#209](https://github.com/swapkit/wallets/pull/209) [`542e1f8`](https://github.com/swapkit/wallets/commit/542e1f8126b4045c9b38e8a4371380223745aa49) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The keystore wallet now declares that it can sign Bitcoin messages (`signingSupport[Chain.Bitcoin].btcMessage`, carried on the connected Bitcoin wallet as `signing.btcMessage`), so flows that need one, like cancelling a Harbor Bitcoin limit order, can use it. A keystore using a Bitcoin address type that Bitcoin message signatures cannot express, such as Taproot, does not declare it.
- [#215](https://github.com/swapkit/wallets/pull/215) [`5904076`](https://github.com/swapkit/wallets/commit/5904076f28afd4866331fd735f3b0d7f6dd2adaf) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger keeps signing Zcash through the NU7 network upgrade (mainnet block 3,543,405, around 5 November 2026). The Ledger Zcash signer kit moves to 0.9.0, the first release whose mainnet table carries the NU7 consensus branch id `0x77190ad9`, and the client now maps a transaction built under NU7 to that activation height. Each previous transaction is framed with the same height, so a v4 input is hashed under the branch the transaction is signed for rather than the kit's default. Before NU7 nothing changes: transactions built under Ironwood still sign under Ironwood. The device must run the Zcash app release that accepts the NU7 branch id, installed from Ledger Live. The Device Management Kit moves to 1.11.0, with the Ethereum signer kit and context module on the matching releases, and `@swapkit/utxo-signer` to 3.2.0 across the wallet packages.
- [#215](https://github.com/swapkit/wallets/pull/215) [`5904076`](https://github.com/swapkit/wallets/commit/5904076f28afd4866331fd735f3b0d7f6dd2adaf) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:
- [#182](https://github.com/swapkit/wallets/pull/182) [`190babc`](https://github.com/swapkit/wallets/commit/190babc006c9ff5cc54fc71e3098f1556e7ab2ed) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add HyperCore (Hyperliquid) support to the Trezor wallet for USDC transfers and swaps. (via @swapkit/wallet-hardware@6.3.0)
- [#208](https://github.com/swapkit/wallets/pull/208) [`6e087ca`](https://github.com/swapkit/wallets/commit/6e087ca27f3890c5ea627481b9a2d3cffff14234) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Sign Zcash sends and swaps on Ledger again. The connector told the device that change returns to the account's receive address, and the Zcash app only accepts a change path on the internal chain (`…/1/x`), so every transaction was refused with status `6986` before the review screen. Change on a receive address is now left for the device to show as a regular output, which you approve along with the payment. (via @swapkit/wallet-hardware@6.3.0)
- [#216](https://github.com/swapkit/wallets/pull/216) [`894f4bd`](https://github.com/swapkit/wallets/commit/894f4bd0e6a42deed66e9400abd18fbf625ed574) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor signs transparent Zcash as version 5 transactions, carrying the branch id, expiry and lock time of the transaction it was handed instead of a fixed version 4 header. Signing as v4 made Trezor Connect fetch and parse every previous transaction, and it cannot read the v6 transactions in use since Ironwood, so spending ZEC received that way failed with "Transaction has unexpected data"; v5 commits to the input amounts directly and needs no previous transactions. It also keeps Trezor working through the NU7 network upgrade (mainnet block 3,543,405, around 5 November 2026), which rejects version 4 transactions: the SDK resolves the branch id and version from the block height, and the signer now passes them through. `signPCZT` returns a v5 PCZT carrying the header Trezor signed, so the transaction extracted from it matches the signatures. A transaction handed over as raw bytes carries no input amounts, so the signer now looks them up by outpoint before signing and refuses when one cannot be resolved, instead of asking the device to sign zero-value inputs. (via @swapkit/wallet-hardware@6.3.0)
- [#210](https://github.com/swapkit/wallets/pull/210) [`4e3f9f7`](https://github.com/swapkit/wallets/commit/4e3f9f7f4c955f2eca10ca2419d3db5089a8c0e2) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OneKey now connects Stellar, TON, TRON and NEAR on mainnet, alongside its EVM chains. Bitcoin and Solana connections work again: they were looking for wallet providers the OneKey extension never exposes, so connecting either chain always failed. A TRON or Stellar signature from OneKey is rejected if it covers a different transaction than the one requested. (via @swapkit/wallet-extensions@4.9.0)

## 6.1.0

### Minor Changes

- [#206](https://github.com/swapkit/wallets/pull/206) [`8b72bc7`](https://github.com/swapkit/wallets/commit/8b72bc72c8a5eb45792ac6af0d05dbec6d554d2d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Wallet connectors now declare every signing capability they have in one `signingSupport` map on the wallet descriptor, per chain: `direct` (sign a transaction without broadcasting it), `typedData` (EIP-712 typed data) and `btcMessage` (Bitcoin message signing), e.g. `metamaskWallet.connectMetamask.signingSupport[Chain.Ethereum]` is `{ direct: true, typedData: true }`. Each connected chain wallet also carries its entry as `signing`. A capability that is not listed means the connector cannot do it on that chain.
- [#206](https://github.com/swapkit/wallets/pull/206) [`8b72bc7`](https://github.com/swapkit/wallets/commit/8b72bc72c8a5eb45792ac6af0d05dbec6d554d2d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:
- [#199](https://github.com/swapkit/wallets/pull/199) [`d8f31cf`](https://github.com/swapkit/wallets/commit/d8f31cf2b8e35d4d2960a77bba9f1d11ca7514f9) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Cardano support to the Ledger wallet for ADA transfers, including native tokens returned as change. (via @swapkit/wallet-hardware@6.2.0)
- [#197](https://github.com/swapkit/wallets/pull/197) [`9d12547`](https://github.com/swapkit/wallets/commit/9d1254709b882c4f8428e105056b6a607b5dcd19) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Robinhood Chain support to the Ledger wallet. Ledger has not published network metadata for Robinhood yet, so the device shows the transaction as a blind signature on an unknown network. (via @swapkit/wallet-hardware@6.2.0)
- [#198](https://github.com/swapkit/wallets/pull/198) [`d135c23`](https://github.com/swapkit/wallets/commit/d135c23031bd6abb74e3f7327e40bf237dc0f859) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Stellar support to the Ledger wallet for XLM and Stellar asset payments, trustlines and fee bump transactions. The device shows the transaction exactly as it will be submitted. (via @swapkit/wallet-hardware@6.2.0)
- [#200](https://github.com/swapkit/wallets/pull/200) [`905249f`](https://github.com/swapkit/wallets/commit/905249ff52bec255e3c49d3b837e72ac6dcb5e3c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add TON support to the Ledger wallet for TON and jetton transfers. The Ledger TON app signs one message per transaction, and payloads it cannot display need blind signing enabled on the device. (via @swapkit/wallet-hardware@6.2.0)
- [#188](https://github.com/swapkit/wallets/pull/188) [`50b40ae`](https://github.com/swapkit/wallets/commit/50b40ae157d131afd79929725f343ea2a75b5326) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Sign Zcash transactions on Trezor. The connector asked Trezor Connect for the coin `zcash`, which Connect resolves by path when fetching an address but only by ticker when signing, so every Zcash send and swap failed with `Method_UnknownCoin` before reaching the device. It now passes `zec`. (via @swapkit/wallet-hardware@6.2.0)

## 6.0.0

### Major Changes

- [#181](https://github.com/swapkit/wallets/pull/181) [`013585c`](https://github.com/swapkit/wallets/commit/013585c5bb5dacbc2ecbf92e6b56e8a482cdb03e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **`loadWallet(WalletOption.OKX_MOBILE)` now returns the OKX wallet (`connectOkx`) instead of the generic EVM wallet (`connectEVMWallet`).** OKX Mobile is the same OKX integration running inside the OKX app's browser, so it now offers the same chains as the extension instead of only EVM chains. To migrate, replace `connectEVMWallet(chains, WalletOption.OKX_MOBILE)` with `connectOkx(chains)`. Connected chains are reported with the `OKX` wallet type, which is what the SwapKit widget already did for OKX Mobile. Importing `evmWallet` from `@swapkit/wallet-extensions/evm-extensions` and passing `WalletOption.OKX_MOBILE` keeps working unchanged. Like the OKX extension, OKX Mobile no longer follows EVM account switches in the wallet: reconnect after switching accounts.

### Minor Changes

- [#181](https://github.com/swapkit/wallets/pull/181) [`013585c`](https://github.com/swapkit/wallets/commit/013585c5bb5dacbc2ecbf92e6b56e8a482cdb03e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet now connects Solana and Cardano, plus the Arc, HyperEVM and Robinhood EVM chains. A chain the wallet does not expose, such as Cardano on OKX Mobile, is skipped instead of failing the whole connection.

- [#192](https://github.com/swapkit/wallets/pull/192) [`330a196`](https://github.com/swapkit/wallets/commit/330a1968c75b148ff61813113979731481b8f6c2) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet now connects Starknet. Sending needs the `@swapkit/toolboxes` release where the Starknet toolbox reads through its own RPC instead of the wallet's. A Starknet account the user has never used is not deployed yet and fails with `toolbox_starknet_account_not_deployed` until it has been deployed from the OKX Wallet.

- [#191](https://github.com/swapkit/wallets/pull/191) [`369399e`](https://github.com/swapkit/wallets/commit/369399ee0f911ff45f679f61e2e7c6bc39b6b160) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - OKX Wallet now connects TON through the TON Connect bridge OKX injects as `window.okxTonWallet`. The first connection needs a TON Connect manifest URL in `SKConfig.integrations.tonConnect.manifestUrl`, the same one the TON Connect wallet uses. Sweeping the whole balance is not supported over TON Connect.

### Patch Changes

- [#201](https://github.com/swapkit/wallets/pull/201) [`f0b1fac`](https://github.com/swapkit/wallets/commit/f0b1fac7c9e7bfd8b8d25853f9463d1515de813d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Pin ethers to the same version `@swapkit/toolboxes` requires, so applications that install both no longer end up with two copies of ethers. Two copies made the SDK treat browser and hardware wallets as plain RPC providers and fail with a gas estimation error when the wallet was on a different network than the swap.

- [#203](https://github.com/swapkit/wallets/pull/203) [`f3d5e76`](https://github.com/swapkit/wallets/commit/f3d5e76875593767d4075fed5bfb7bd1cb8958a1) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#373](https://github.com/swapkit/sdk/pull/373) [`218e46d`](https://github.com/swapkit/sdk/commit/218e46d12d423e0420143ec410f0a4c8d102ab8d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add the `toolbox_lightspark_*` block (91301 to 91313) to `SwapKitError.ErrorCode` for the new Lightning toolbox: `toolbox_lightspark_missing_credentials`, `toolbox_lightspark_invalid_invoice`, `toolbox_lightspark_invoice_amount_mismatch`, `toolbox_lightspark_invoice_destination_mismatch`, `toolbox_lightspark_invoice_expired`, `toolbox_lightspark_invoice_already_settled`, `toolbox_lightspark_fee_limit_exceeded`, `toolbox_lightspark_invalid_params`, `toolbox_lightspark_api_error`, `toolbox_lightspark_invalid_amount`, `toolbox_lightspark_invalid_destination`, `toolbox_lightspark_network_mismatch` and `toolbox_lightspark_signing_key_unavailable`. An unloadable node signing key is reported as `toolbox_lightspark_signing_key_unavailable`, distinct from `toolbox_lightspark_missing_credentials`, so an integrator branching on the code can tell an unloaded key from an absent credential. (via @swapkit/helpers@6.2.0)
  - [#447](https://github.com/swapkit/sdk/pull/447) [`b827853`](https://github.com/swapkit/sdk/commit/b827853cd1bfa68a9bd733843b3740f10ecab359) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.2.0)
  - [#449](https://github.com/swapkit/sdk/pull/449) [`e105e04`](https://github.com/swapkit/sdk/commit/e105e0417e77c486406706ecf1c0ed12c77c4375) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Starknet toolbox uses a wallet-provided account only to sign and send. Network reads and fee estimates go through the configured Starknet RPC, so wallets that bundle an older starknet.js (such as OKX Wallet) no longer fail with `getClassHashAt` of undefined or an "Invalid block id" error. (via @swapkit/toolboxes@6.4.0)

- [#195](https://github.com/swapkit/wallets/pull/195) [`c7aedbd`](https://github.com/swapkit/wallets/commit/c7aedbd9a9ef43aa207d9db3d91e64966ed20e43) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TON Connect now rejects transactions whose `sendMode` is not `3` (pay gas separately, ignore errors) instead of sending them with the wallet's own mode. TON Connect cannot pass a send mode to the wallet, so any other mode would have been silently replaced.

- [#196](https://github.com/swapkit/wallets/pull/196) [`7717cfa`](https://github.com/swapkit/wallets/commit/7717cfac8e9fad8c413c9bbfe23b7992f9706448) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TON Connect now rejects `transfer` with `sweep: true` for native TON instead of silently sending the given amount, since the wallet cannot send the whole balance. Jetton sweeps are passed through and send the full token balance.

- Updated dependencies [[`f0b1fac`](https://github.com/swapkit/wallets/commit/f0b1fac7c9e7bfd8b8d25853f9463d1515de813d), [`013585c`](https://github.com/swapkit/wallets/commit/013585c5bb5dacbc2ecbf92e6b56e8a482cdb03e), [`330a196`](https://github.com/swapkit/wallets/commit/330a1968c75b148ff61813113979731481b8f6c2), [`369399e`](https://github.com/swapkit/wallets/commit/369399ee0f911ff45f679f61e2e7c6bc39b6b160), [`f3d5e76`](https://github.com/swapkit/wallets/commit/f3d5e76875593767d4075fed5bfb7bd1cb8958a1)]:
  - @swapkit/wallet-extensions@4.7.0
  - @swapkit/wallet-hardware@6.1.1

## 5.2.0

### Minor Changes

- [#185](https://github.com/swapkit/wallets/pull/185) [`fc324e9`](https://github.com/swapkit/wallets/commit/fc324e9c3c552bfc8e0b6fe61df14c55a4e37085) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Solana to the Ledger Wallet connector (`connectLedgerWalletProvider`) and move it to Ledger Wallet Provider v2 (`@ledgerhq/ledger-wallet-provider` 2.0.0 with the `-evm` and `-solana` family packages, both wired into `initializeLedgerProvider`). Ledger exposes Solana as a Wallet Standard wallet that the connector hands to the SwapKit Solana toolbox; EVM networks and Solana connect in separate calls; asking for both at once fails with `wallet_ledger_wallet_provider_mixed_families` (80205). Ledger only registers the Solana wallet when Solana is enabled for the dApp. As a safeguard, a transaction handed back without our signature fails with the new `wallet_ledger_wallet_provider_signing_failed` error (80204) instead of being broadcast.
- [#186](https://github.com/swapkit/wallets/pull/186) [`12d7ef8`](https://github.com/swapkit/wallets/commit/12d7ef8fbae997d1bc7e54c80be949fc4a21df29) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:
- [#168](https://github.com/swapkit/wallets/pull/168) [`b79b38d`](https://github.com/swapkit/wallets/commit/b79b38d80fa5fdd51549c2ce0afd5ac7364965d6) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TON Connect now reads its manifest URL from `SKConfig.integrations.tonConnect.manifestUrl` when none is passed to `connectTonConnect`, matching how other wallets read their configuration. An explicitly passed `manifestUrl` still takes precedence.
- [#183](https://github.com/swapkit/wallets/pull/183) [`c70b145`](https://github.com/swapkit/wallets/commit/c70b145d0c22ba5c965f0c2edbb2f95aecfda688) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Cardano support to the Trezor wallet for ADA transfers, including native tokens returned as change. (via @swapkit/wallet-hardware@6.1.0)
- [#175](https://github.com/swapkit/wallets/pull/175) [`eda85f4`](https://github.com/swapkit/wallets/commit/eda85f47eb7ecdfc0c43dc0d3a8135c20e23ca22) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Solana support to the Trezor wallet. (via @swapkit/wallet-hardware@6.1.0)
- [#180](https://github.com/swapkit/wallets/pull/180) [`87401f9`](https://github.com/swapkit/wallets/commit/87401f9beecb7e45e4b808a216a67bcc4e57b9cd) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Stellar support to the Trezor wallet. (via @swapkit/wallet-hardware@6.1.0)
- [#173](https://github.com/swapkit/wallets/pull/173) [`93e7b81`](https://github.com/swapkit/wallets/commit/93e7b81fb8a364819c9e39653a086dc9abe321b1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Tron support to the Trezor wallet for TRX and TRC20 transfers. (via @swapkit/wallet-hardware@6.1.0)
- [#174](https://github.com/swapkit/wallets/pull/174) [`a2f67a1`](https://github.com/swapkit/wallets/commit/a2f67a180c7f04b83670130281d74db72a792e33) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add XRP support to the Trezor wallet for native XRP payments. (via @swapkit/wallet-hardware@6.1.0)

## 5.1.1

### Patch Changes

- [#177](https://github.com/swapkit/wallets/pull/177) [`b1ade19`](https://github.com/swapkit/wallets/commit/b1ade19247a2e0661ad4b4f165d2880914c0a5c7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Fix Trezor signing of UTXO memos longer than 75 bytes and stop Zcash transactions from dropping an unreadable memo (via @swapkit/wallet-hardware@6.0.1)

## 5.1.0

### Minor Changes

- [#137](https://github.com/swapkit/wallets/pull/137) [`6f2d300`](https://github.com/swapkit/wallets/commit/6f2d300b8096b535d224b043a9b214a63852d069) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Migrate Ledger connections to the Device Management Kit by default. `@swapkit/wallets` and `@swapkit/sdk` re-export the Ledger wallet, so they carry these changes too.
- [#154](https://github.com/swapkit/wallets/pull/154) [`fcae112`](https://github.com/swapkit/wallets/commit/fcae112bc8c0c5f02175383a663d0bab3232a03b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add the Ledger Wallet connector built on the [Ledger Wallet Provider](https://developers.ledger.com/docs/ledger-wallet-provider/overview) (`connectLedgerWalletProvider`, `@swapkit/wallets/ledger-wallet-provider`). Unlike `@swapkit/wallets/ledger` it never owns the WebHID/WebUSB transport — Ledger's SDK handles device pairing, account selection and the signing UI behind one EIP-1193 provider announced over EIP-6963 — which makes it usable from embedded surfaces such as the widget. EVM-only: it covers the eleven SwapKit chains on Ledger Wallet's network list (Ethereum, Arbitrum, Arc, Avalanche, Base, BNB Smart Chain, Linea, Optimism, Polygon, Robinhood, Sonic). `LEDGER_WALLET_PROVIDER` and the `wallet_ledger_wallet_provider_*` error codes (80201-80203) register through the `@swapkit/helpers` extensible registries.
- [#137](https://github.com/swapkit/wallets/pull/137) [`6f2d300`](https://github.com/swapkit/wallets/commit/6f2d300b8096b535d224b043a9b214a63852d069) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Ledger Bitcoin wallets take their script type from the account path (BIP44 legacy, BIP49 nested SegWit, BIP84 native SegWit, BIP86 taproot) and fall back to the address form only for a custom purpose, so `scriptType` and `getAddressFromKeys` report the account's real type. The other Ledger UTXO chains keep taking it from the address the device returns, which is the form their app signs for.
- [#169](https://github.com/swapkit/wallets/pull/169) [`fcab151`](https://github.com/swapkit/wallets/commit/fcab151f355f03920e1d34a3ac36ea77bc96b0fa) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Sign Solana transactions with MetaMask. The connector asked MetaMask for `solana_signTransaction`, a method the multichain session never authorizes, so every Solana swap failed with "not authorized". It now calls `signTransaction` with the account and scope MetaMask expects and reads the `signedTransaction` it returns. Also updates `@metamask/connect-multichain` to 1.2.0.
- [#176](https://github.com/swapkit/wallets/pull/176) [`37260ef`](https://github.com/swapkit/wallets/commit/37260ef9e3a3c8f7a48d56e6e11a1d5939d9dcbc) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:
- [#171](https://github.com/swapkit/wallets/pull/171) [`2a35c24`](https://github.com/swapkit/wallets/commit/2a35c243bd32ed89686f08eed1f97bfa4b740989) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor Bitcoin wallets connect on a BIP86 path as taproot accounts: the toolbox gets the `P2TR` script type, the device signs with `SPENDTAPROOT` and the returned PSBT carries each input's `tapKeySig`, so it finalizes. Other Trezor UTXO chains still reject an `86'` path.
- [#169](https://github.com/swapkit/wallets/pull/169) [`fcab151`](https://github.com/swapkit/wallets/commit/fcab151f355f03920e1d34a3ac36ea77bc96b0fa) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Deprecate connecting MetaMask through `connectEVMWallet` (`WalletOption.METAMASK`, also its default `walletType`). It keeps working for now and will be removed in the next major; use `connectMetamask` from `@swapkit/wallets/metamask`, which supports EVM and Solana in one session. (via @swapkit/wallet-extensions@4.6.5)
- [#165](https://github.com/swapkit/wallets/pull/165) [`95568eb`](https://github.com/swapkit/wallets/commit/95568eb36c29cfabef29188d12ebdfd90416a92e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Remove Monad from the Phantom connector since Phantom no longer supports it. (via @swapkit/wallet-extensions@4.6.5)
- [#172](https://github.com/swapkit/wallets/pull/172) [`2e6cc48`](https://github.com/swapkit/wallets/commit/2e6cc48d67302ec77da01eb01ef8fd2ce01eb3d4) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Hyperevm and Robinhood support to the Trezor wallet. (via @swapkit/wallet-hardware@6.0.0)

## 5.0.1

### Patch Changes

- [#155](https://github.com/swapkit/wallets/pull/155) [`c515075`](https://github.com/swapkit/wallets/commit/c51507521cb025ada9a859066f94cff907b7a4a8) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Remove the discontinued CTRL (formerly XDEFI) wallet connector, injected-provider types, lazy loader and default SDK registration. The `@swapkit/wallet-extensions/ctrl` and `@swapkit/wallets/ctrl` subpaths, `ctrlWallet`, `connectCtrl` and `CTRL_SUPPORTED_CHAINS` are no longer available. Remove these imports and select a supported wallet instead.
- [#164](https://github.com/swapkit/wallets/pull/164) [`d43fffe`](https://github.com/swapkit/wallets/commit/d43fffe7942bfa8d1de5d596449ab6cb38cc57dd) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Remove Leap support from the wallet registry, lazy loader and injected provider types. The Keplr connector now accepts only its chain list and connects to Keplr. Integrations must remove Leap from wallet configuration and use a supported wallet instead.
- [#161](https://github.com/swapkit/wallets/pull/161) [`b1ea87d`](https://github.com/swapkit/wallets/commit/b1ea87d9d9d5cd87443692f7770a9552b09f2c46) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Sign Bitcoin swaps from a legacy address on Ledger. The API attaches both `witnessUtxo` and `nonWitnessUtxo` to every input, and the device reads `witnessUtxo` as a claim that the input is segwit, so a P2PKH input under a `pkh(@0/**)` policy contradicted itself and signing failed with `0x6a80`. The field is now dropped for legacy accounts only; nested segwit still gets both. (via @swapkit/wallet-hardware@5.0.1)
- [#162](https://github.com/swapkit/wallets/pull/162) [`e29b91f`](https://github.com/swapkit/wallets/commit/e29b91fc24c87391bece3edc6bc485c8c04779d1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Sign Bitcoin and Litecoin swaps from a nested segwit (P2SH-P2WPKH) address on Ledger and Trezor. The API omits `redeemScript` on P2SH-wrapped segwit inputs, which the devices tolerate — they sign such an input without it — but client-side finalization does not, so assembly failed with `inputType: sh without redeemScript` after the user had already confirmed on the device. Both PSBT signers now restore the field, and only on inputs whose scriptPubKey provably matches the redeem script derived from the signing pubkey; anything else is left untouched. (via @swapkit/wallet-hardware@5.0.1)

## 5.0.0

### Major Changes

- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **The keystore wallet is aligned with `@swapkit/wallet-keystore@6.0.0`.**
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **Built on SwapKit SDK 6 (`@swapkit/helpers`, `@swapkit/toolboxes`, `@swapkit/server` and `@swapkit/wallet-keystore` 6.0.0), which breaks public API these packages expose.**
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Extension wallets build their UTXO toolboxes with the script type of the address the extension returns (CTRL, Bitget, OKX, OneKey, KeepKey BEX and Vultisig), so a taproot or nested-segwit account is no longer reported as native segwit through `scriptType` and `getAddressFromKeys`. Without an address the toolbox keeps the chain default; an address of another chain or of a form the SDK cannot spend from (such as P2WSH) now fails the connect with the SDK's `toolbox_utxo_invalid_address` or `toolbox_utxo_unsupported_script_type`. Vultisig and CTRL now request the address before building the toolbox for every UTXO chain but Zcash.
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger UTXO wallets build their toolbox with the script type of the address the device returns, so `scriptType` and `getAddressFromKeys` report the Ledger account's real type (BIP44 legacy, BIP49 nested SegWit or BIP84 native SegWit) instead of the chain default. Ledger signs by the path's wallet format, so a BIP86 path keeps its native SegWit address and is reported as such. An address the SDK cannot spend from now fails the connect with `toolbox_utxo_invalid_address` or `toolbox_utxo_unsupported_script_type`.
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The passkeys Bitcoin wallet builds its toolbox with the script type its payment address encodes, so `scriptType` and `getAddressFromKeys` report the account's real type (native segwit, nested segwit or taproot) instead of the chain default. Addresses and signing are unchanged.
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor UTXO wallets build their toolboxes with the script type the account path states (BIP44 legacy, BIP49 nested SegWit, BIP84 native SegWit), so `scriptType` and `getAddressFromKeys` report the Trezor account's real type instead of the chain default. Paths, addresses and device signing are unchanged.
- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Follow the SDK's move to mainnet only, which removes `SKConfig` `envs.isStagenet`: WalletConnect always uses the NEAR mainnet namespace.
- [#156](https://github.com/swapkit/wallets/pull/156) [`9bf7e9e`](https://github.com/swapkit/wallets/commit/9bf7e9ef5b92ab204da471fce45aac139f56c1b3) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Phantom: temporarily disable Bitcoin. Phantom deprecated the injected `window.phantom.bitcoin` provider and the Wallet Standard fallback no longer finds a Bitcoin signer, so connecting with every supported chain failed with `wallet_phantom_not_found` and took Ethereum, Monad and Solana down with it. Bitcoin is removed from Phantom's supported chains while the integration is reviewed; the Bitcoin connection code is kept. (via @swapkit/wallet-extensions@4.6.3)

## 4.13.1

### Patch Changes

- [#151](https://github.com/swapkit/wallets/pull/151) [`7abc5ef`](https://github.com/swapkit/wallets/commit/7abc5ef5be20ce512cf5ed13a7efa38e945dcc97) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Arc (`Chain.Arc`, chain id 5042) to the Trezor connector. Trezor ships a signed network definition for chain 5042 (name `Arc`, symbol `USDC`, slip44 60), so the device shows the network and the native gas token correctly without any extra handling. (via @swapkit/wallet-hardware@4.11.0)
- [#152](https://github.com/swapkit/wallets/pull/152) [`b9f735c`](https://github.com/swapkit/wallets/commit/b9f735cd730385a752a32ccb5575e58c154a75d5) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger EVM: clear-sign ERC20 approvals on ARC, a chain the Ethereum app doesn't know yet. (via @swapkit/wallet-hardware@4.11.0)

## 4.13.0

### Minor Changes

- [#149](https://github.com/swapkit/wallets/pull/149) [`ef6fb67`](https://github.com/swapkit/wallets/commit/ef6fb67d7eaa92dbf0ec0362f3f28646fce9ebdc) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Arc (`Chain.Arc`, chain id 5042, USDC native gas) to the connectors that keep an explicit chain list: WalletConnect (`eip155:5042` namespace), Coinbase Wallet SDK, Ledger, Trezor and KeepKey. Connectors built on `EVMChains` (MetaMask, EVM extensions / EIP-6963, Trust Wallet, Bitget, Passkeys) already picked Arc up from `@swapkit/helpers` 5.2.1.

### Patch Changes

- [#150](https://github.com/swapkit/wallets/pull/150) [`db4f182`](https://github.com/swapkit/wallets/commit/db4f1820a8890abad0e956fcc45f87127c462478) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#404](https://github.com/swapkit/sdk/pull/404) [`ce7f02d`](https://github.com/swapkit/sdk/commit/ce7f02def2c25307c403b20f213a383834ab8bcc) Thanks [@towanTG](https://github.com/towanTG)! - Changes base url for token icons (via @swapkit/helpers@5.4.1)
  - [#401](https://github.com/swapkit/sdk/pull/401) [`7f87112`](https://github.com/swapkit/sdk/commit/7f871121b2949d12de4e5809be7fb544f119dec8) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `generatePhrase` now defaults to a 24-word (256-bit entropy) seed phrase, accepts every BIP39 length (12, 15, 18, 21 or 24 words) and throws `wallet_keystore_invalid_word_count` (21903, added to `@swapkit/helpers`) for anything else instead of silently using 256 bits. New `generateKeystore({ password, wordCount })` creates a phrase and its encrypted keystore in one call; `PhraseWordCount` is exported for wallet-creation UIs offering the choice. (via @swapkit/helpers@5.4.1)
  - [#405](https://github.com/swapkit/sdk/pull/405) [`cbbfdcf`](https://github.com/swapkit/sdk/commit/cbbfdcfbf676855f5bff53547854a725b29f1a7b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add public Arc mainnet RPC (`https://rpc.mainnet.arc.io`) as the default `rpcUrls` entry for `Chain.Arc` (via @swapkit/helpers@5.4.1)
  - [#399](https://github.com/swapkit/sdk/pull/399) [`70749e7`](https://github.com/swapkit/sdk/commit/70749e7899630daabc371a36c498f62b9da1c62f) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@5.4.1)
  - [#374](https://github.com/swapkit/sdk/pull/374) [`54d0f14`](https://github.com/swapkit/sdk/commit/54d0f14ec3d58e66b0036ad6c8dcfd0f823dbd2a) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `ChainflipBroker.fundStateChainAccount` accepts a hex state chain account explicitly instead of relying on the substrate address validator, which no longer treats hex as an address. Hex accounts must now be a full 32-byte `AccountId32`; shorter hex values used to pass validation and then fail in the gateway call.
  - [#382](https://github.com/swapkit/sdk/pull/382) [`2ef09ec`](https://github.com/swapkit/sdk/commit/2ef09ec782e61176e2576554c25cca6d8f2374de) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Arc (`5042`) EVM chain: chain/chainId enums, chain config, EVM toolbox wiring, and native `ARC.USDC` gas-asset handling in `isGasAsset` / `getCommonAssetInfo` / `getAssetType` / `getTokenAddress`. Arc ships with rpcUrls: [], so connectKeystore skips it and toolbox calls fail with helpers_chain_no_public_or_set_rpc_url until SKConfig.setRpcUrl(Chain.Arc, […]) is set (via @swapkit/toolboxes@5.4.0)
  - [#385](https://github.com/swapkit/sdk/pull/385) [`c8e9da7`](https://github.com/swapkit/sdk/commit/c8e9da74d13ad5b8c533d626400feff9364420fa) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Expose the address form an address string decodes to, instead of discarding it behind a boolean. Address validation already computed the script type; new siblings surface it without changing any existing validator's return type: (via @swapkit/toolboxes@5.4.0)
  - [#393](https://github.com/swapkit/sdk/pull/393) [`25570ca`](https://github.com/swapkit/sdk/commit/25570ca23f90b4ed104061b5561c35ab1c47f1c6) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **One table describes the UTXO script types.** `@swapkit/helpers` now exports `UTXOScriptType` (with `P2SH_P2WPKH` and `P2TR` alongside `P2PKH` and `P2WPKH`), `UTXO_SCRIPT_TYPES` (BIP43 purpose, input and output size in vBytes, witness flag per type), `UTXO_SCRIPT_TYPE_LIST`, and the path helpers `getPurposeFromPath`, `getUTXOScriptTypeForPurpose` and `getUTXOScriptTypeForPath`. Error key `toolbox_utxo_unsupported_script_type` (50315) is reserved for the toolboxes. (via @swapkit/toolboxes@5.4.0)
  - [#391](https://github.com/swapkit/sdk/pull/391) [`cf94a27`](https://github.com/swapkit/sdk/commit/cf94a27a52ac37c78d3a72bbbe7ee3acf14c192e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **Eight fixes to the UTXO send path**, reached today by external signers spending from legacy Bitcoin and Litecoin addresses, and by every chain without segwit. (via @swapkit/toolboxes@5.4.0)
  - [#379](https://github.com/swapkit/sdk/pull/379) [`4450ac4`](https://github.com/swapkit/sdk/commit/4450ac4200a565d5ce38a26d31f3836a3713ff75) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `derivationPathToString` now accepts sliced derivation paths through the new `DerivationPathLike` (`readonly (number | undefined)[]`) type, so prefixes no longer need to be cast to `DerivationPathArray`. (via @swapkit/toolboxes@5.4.0)
  - [#362](https://github.com/swapkit/sdk/pull/362) [`cbbfccd`](https://github.com/swapkit/sdk/commit/cbbfccdcbbe3e5ad3ffb531a030e2562c8e3f470) Thanks [@towanTG](https://github.com/towanTG)! - Preserve stored numeric precision across comparisons, arithmetic operands, copies, `set`, and AssetValue conversion instead of converting through display-rounded strings. Compare exact values regardless of declared asset decimals, and cap arithmetic results at 64 decimal places without mis-scaling longer inputs or turning small nonzero divisors into zero. Fix half-up display carries and explicit base-unit rescaling while preserving asset identity and destination decimals. (via @swapkit/toolboxes@5.4.0)
  - [#371](https://github.com/swapkit/sdk/pull/371) [`6236419`](https://github.com/swapkit/sdk/commit/623641928563f9e0141c47395a2e1febbd182093) Thanks [@ice-chillios](https://github.com/ice-chillios)! - EVM nonce derivation now reads the "pending" transaction count and serialises allocation per chainId:address behind an expiring monotonic floor, so concurrent sends from one address no longer reuse a mined-only count and silently replace each other in the mempool. Allocations are released when a send provably never reached the wire (gas or fee estimation failure, a rejected send, a signer that cannot sign), so a failed attempt no longer strands a nonce gap; transport-ambiguous failures keep the nonce reserved until the floor expires, and a floor never expires while one of its nonces is held by an in-flight send (a signature awaiting hardware or wallet confirmation cannot have its nonce re-issued). sendTransaction and state-changing contract calls both resolve through the signer's own provider when it carries one — approve + send from a single toolbox share one floor, and the transport-failure fallback broadcast and its hash lookup go through that same provider. Caller-supplied nonces are honoured on the ERC-20 transfer and approval builder paths. The native sweep builder no longer pins a nonce into the built transaction — the OP-stack L1 fee serialisation performs its own plain "pending" read for byte-length only (build-only APIs consume no allocation) — so both `transfer` and a two-step `createTransaction`/`sendTransaction` sweep allocate through the floor on the send path. The toolbox `broadcastTransaction` no longer crashes when invoked (previously an unbound method reference). (via @swapkit/toolboxes@5.3.0)
  - [#380](https://github.com/swapkit/sdk/pull/380) [`9e8158f`](https://github.com/swapkit/sdk/commit/9e8158f012909b540652f0047f719482628724e1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TRON transaction failures now carry a diagnostic payload instead of a bare error key. (via @swapkit/toolboxes@5.3.0)
  - [#381](https://github.com/swapkit/sdk/pull/381) [`3b750ec`](https://github.com/swapkit/sdk/commit/3b750ec492b40b028f50c1adcf2347c647ad3f2f) Thanks [@ochhii1337](https://github.com/ochhii1337)! - TON's native coin is now `GRAM`, so the gas asset is `TON.GRAM` instead of `TON.TON`. (via @swapkit/toolboxes@5.3.0)
  - Update generated token lists. (via @swapkit/toolboxes@5.3.0)
  - Update generated token lists. (via @swapkit/helpers@5.3.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.6)

- Updated dependencies [[`ef6fb67`](https://github.com/swapkit/wallets/commit/ef6fb67d7eaa92dbf0ec0362f3f28646fce9ebdc), [`db4f182`](https://github.com/swapkit/wallets/commit/db4f1820a8890abad0e956fcc45f87127c462478), [`0848590`](https://github.com/swapkit/wallets/commit/084859002565e8cd1f725ebfaa962dbe95d06609)]:
  - @swapkit/wallet-hardware@4.10.0
  - @swapkit/wallet-extensions@4.6.2

## 4.12.1

### Patch Changes

- [#146](https://github.com/swapkit/wallets/pull/146) [`4edcebe`](https://github.com/swapkit/wallets/commit/4edcebe5b8b7cf6f3f4e057630c37b8a65ddb013) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#376](https://github.com/swapkit/sdk/pull/376) [`b1a722a`](https://github.com/swapkit/sdk/commit/b1a722afc2aa41c27b74c041cc0521d350a68b18) Thanks [@towanTG](https://github.com/towanTG)! - SwapKitPlugin: accept the canonical HyperCore USDC HIP-1 identifier (`HYPE.USDC-USDC:0x6d1e7cde53ba9467b783cb7c530ce054`) that the API now emits for Hype sendAsset routes, alongside the legacy HyperEVM ERC-20 form (`HYPE.USDC-0xb88339…`). Previously such routes were rejected with `plugin_swapkit_invalid_transaction`. (via @swapkit/plugins@5.0.5)
  - Update generated token lists. (via @swapkit/plugins@5.0.5)
  - [`1c3d941`](https://github.com/swapkit/sdk/commit/1c3d941eecfe123aa29fd34cd710f848fcb1122f) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **Derived addresses change for a non-zero index or an explicit derivation path.** Index 0 without a path is unchanged everywhere, which is why this ships as a minor rather than a major. EVM (every chain, including the OP-stack ones) declared `derivationPath` and `index` and read neither, so every phrase collapsed onto `m/44'/60'/0'/0/0`. Sui and Ripple had no path or index parameter at all and always used their library's default path. Cardano applied `index` to the address index but never read `derivationPath` and hardcoded the account to 0. Zcash overwrote the last slot of an explicit path with `index`. All of these now honour supported values, so the address returned for a non-zero index — or for an explicit path — differs from earlier versions. Nothing is lost: the funds stay at the previous address, which is unchanged and still reachable by requesting index 0 with no path. Cached addresses, saved address books, deposit instructions and in-flight quotes built against the old behaviour will no longer match, so audit anything that persisted an address before upgrading. (via @swapkit/helpers@5.2.0)
  - Update generated token lists. (via @swapkit/helpers@5.2.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.5)
  - Update generated token lists. (via @swapkit/tokens@5.0.4)
  - Update generated token lists. (via @swapkit/helpers@5.2.1)

- Updated dependencies [[`4edcebe`](https://github.com/swapkit/wallets/commit/4edcebe5b8b7cf6f3f4e057630c37b8a65ddb013)]:
  - @swapkit/wallet-extensions@4.6.1
  - @swapkit/wallet-hardware@4.9.34

## 4.12.0

### Minor Changes

- [#144](https://github.com/swapkit/wallets/pull/144) [`da2aa01`](https://github.com/swapkit/wallets/commit/da2aa01feeec748ec023ac19f84df0c51dcb49b5) Thanks [@towanTG](https://github.com/towanTG)! - Add Noir Wallet connector for Zcash (`connectNoirWallet`). Noir Wallet is a shielded-first Zcash browser extension; the connector delegates balance and transaction building to the extension and supports deposit-address swap routes (e.g. NEAR Intents). OP*RETURN memo routes are rejected with `wallet_noir_wallet_memo_not_supported`. `NOIR_WALLET` and the `wallet_noir_wallet*\*`error codes (80101-80103) register through the`@swapkit/helpers` 5.1.0 extensible registries.

### Patch Changes

- [#144](https://github.com/swapkit/wallets/pull/144) [`da2aa01`](https://github.com/swapkit/wallets/commit/da2aa01feeec748ec023ac19f84df0c51dcb49b5) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#346](https://github.com/swapkit/sdk/pull/346) [`8cca094`](https://github.com/swapkit/sdk/commit/8cca094c278b7d89dff8625b4ced3664f8a51209) Thanks [@towanTG](https://github.com/towanTG)! - Make wallet options and SwapKit error keys extensible through module augmentation plus runtime registration. Extension error codes should use the reserved 80000-89999 range, and wallet registrations are automatically added to the default `SKConfig` wallet list. (via @swapkit/helpers@5.1.0)
  - Update generated token lists. (via @swapkit/helpers@5.1.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.3)
  - Update generated token lists. (via @swapkit/helpers@5.0.2)
  - [#363](https://github.com/swapkit/sdk/pull/363) [`7b9f214`](https://github.com/swapkit/sdk/commit/7b9f2145e8644975620db1f2b39775c33cb40d20) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore balances are now API-first: `getBalance` queries the SwapKit (via @swapkit/toolboxes@5.1.0)
  - [#366](https://github.com/swapkit/sdk/pull/366) [`c64be1d`](https://github.com/swapkit/sdk/commit/c64be1d700ef8855495ca9d7ef0ebe18f46687ee) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore chain-query balances take decimals from Hyperliquid spotMeta (via @swapkit/toolboxes@5.1.0)
  - Update generated token lists. (via @swapkit/toolboxes@5.1.0)
  - [#367](https://github.com/swapkit/sdk/pull/367) [`ca8bb2a`](https://github.com/swapkit/sdk/commit/ca8bb2a4a258b1c11475c6b597550e584acce107) Thanks [@towanTG](https://github.com/towanTG)! - Re-export the aleo, aptos, hypercore and stellar toolbox subpaths from the
  - Update generated token lists. (via @swapkit/tokens@5.0.2)
  - Update generated token lists. (via @swapkit/tokens@5.0.1)
  - Update generated token lists. (via @swapkit/helpers@5.0.1)

- [#144](https://github.com/swapkit/wallets/pull/144) [`da2aa01`](https://github.com/swapkit/wallets/commit/da2aa01feeec748ec023ac19f84df0c51dcb49b5) Thanks [@towanTG](https://github.com/towanTG)! - `TON_CONNECT` now registers through the `@swapkit/helpers` 5.1.0 extensible `WalletOption` registry (swapkit/sdk#346) instead of the interim outside-the-enum literal shim. No behavior change — the runtime value stays `"TON_CONNECT"`.

- Updated dependencies [[`da2aa01`](https://github.com/swapkit/wallets/commit/da2aa01feeec748ec023ac19f84df0c51dcb49b5), [`da2aa01`](https://github.com/swapkit/wallets/commit/da2aa01feeec748ec023ac19f84df0c51dcb49b5)]:
  - @swapkit/wallet-extensions@4.6.0
  - @swapkit/wallet-hardware@4.9.33

## 4.11.1

### Patch Changes

- [#141](https://github.com/swapkit/wallets/pull/141) [`bcafa97`](https://github.com/swapkit/wallets/commit/bcafa9727e3bf6f5e246950c486c41605cbcd7f0) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - Update generated token lists. (via @swapkit/helpers@5.0.2)
  - [#363](https://github.com/swapkit/sdk/pull/363) [`7b9f214`](https://github.com/swapkit/sdk/commit/7b9f2145e8644975620db1f2b39775c33cb40d20) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore balances are now API-first: `getBalance` queries the SwapKit (via @swapkit/toolboxes@5.1.0)
  - [#366](https://github.com/swapkit/sdk/pull/366) [`c64be1d`](https://github.com/swapkit/sdk/commit/c64be1d700ef8855495ca9d7ef0ebe18f46687ee) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore chain-query balances take decimals from Hyperliquid spotMeta (via @swapkit/toolboxes@5.1.0)
  - Update generated token lists. (via @swapkit/toolboxes@5.1.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.2)
  - Update generated token lists. (via @swapkit/tokens@5.0.1)
  - Update generated token lists. (via @swapkit/helpers@5.0.1)

- Updated dependencies [[`bcafa97`](https://github.com/swapkit/wallets/commit/bcafa9727e3bf6f5e246950c486c41605cbcd7f0)]:
  - @swapkit/wallet-extensions@4.5.30
  - @swapkit/wallet-hardware@4.9.32

## 4.11.0

### Minor Changes

- [#105](https://github.com/swapkit/wallets/pull/105) [`c400162`](https://github.com/swapkit/wallets/commit/c4001623aa2d7e1e384a16a200d8dcf29366be4f) Thanks [@towanTG](https://github.com/towanTG)! - Replace the injected-provider MetaMask path with the new MetaMask multichain connector.

- [#108](https://github.com/swapkit/wallets/pull/108) [`61a7689`](https://github.com/swapkit/wallets/commit/61a76894332a061f2825cbe4c5ab2f51f1c8c5a4) Thanks [@GiMa-SwapKit](https://github.com/GiMa-SwapKit)! - Add TON Connect as a wallet option (`@swapkit/wallets/tonconnect`).

  TON Connect is the standard wallet connection protocol for the TON blockchain and supports only `Chain.Ton`, including its native token and Jettons. The integration wraps `@tonconnect/ui` for the connect modal, universal links, and bridge sessions, and delegates message building, balances, and fee estimation to the signerless `@swapkit/toolboxes/ton` toolbox. Signing and broadcasting are routed through the connected wallet's `sendTransaction`.

  Notes:

  - Requires a publicly hosted `tonconnect-manifest.json` (`manifestUrl`), or an existing `TonConnectUI` instance can be injected.
  - Sweep transfers (`CARRY_ALL_REMAINING_BALANCE`) are rejected: the TON Connect protocol does not carry a send mode, the wallet chooses it.
  - Detached signing (`sign`) is not supported by the protocol; use `signAndBroadcastTransaction` / `transfer`.

- [#45](https://github.com/swapkit/wallets/pull/45) [`c1c5159`](https://github.com/swapkit/wallets/commit/c1c515956957e027ce7327843cb1aa604b921605) Thanks [@towanTG](https://github.com/towanTG)! - Reuse compatible WalletConnect sessions and pairings instead of force-resetting sessions on every connect.

### Patch Changes

- [#135](https://github.com/swapkit/wallets/pull/135) [`e3f47a4`](https://github.com/swapkit/wallets/commit/e3f47a4f52b076e56375389b52303c6eaeeafe77) Thanks [@towanTG](https://github.com/towanTG)! - MetaMask multichain connect now connects the granted subset of requested chains instead of failing the whole connect when the wallet approves only some scopes; it throws only when nothing was granted.

- [#136](https://github.com/swapkit/wallets/pull/136) [`91fed78`](https://github.com/swapkit/wallets/commit/91fed78e63eed0b0eba7875f978ec8f7ef010ec9) Thanks [@towanTG](https://github.com/towanTG)! - Retry stale WalletConnect pairings with a fresh QR pairing instead of failing the connect.

- [#138](https://github.com/swapkit/wallets/pull/138) [`90ac313`](https://github.com/swapkit/wallets/commit/90ac313d36aa9f81588fd7aa76486193c55ead42) Thanks [@towanTG](https://github.com/towanTG)! - Adapt to the SwapKit SDK 5.0.0 release surface:

  - TON Connect no longer uses the extensible WalletOption registry — helpers 5.0.0
    shipped without it (swapkit/sdk#346 is unmerged). `TON_CONNECT` is now a local
    literal wallet option (`@swapkit/wallets/tonconnect` `option.ts`); runtime
    values and connected-wallet shapes are unchanged, and the registry adoption
    can be restored once a helpers release carries it again.
  - Cosmos transfers (OKX extension, Ledger) pass `getDefaultChainFee(Chain.Cosmos)`
    instead of a numeric gas multiplier — the toolboxes 5.0.0 cosmos client
    (backed by `@swapkit/cosmos-signer`) accepts only an explicit `StdFee`.
  - Root override pins `@swapkit/cosmos-signer` to 0.1.0: toolboxes 5.0.0 peers on
    0.2.0, which was never published (release-run npm E404). 0.1.0 exports every
    symbol toolboxes imports; drop the override once 0.2.0 is on npm.

- [#134](https://github.com/swapkit/wallets/pull/134) [`d68f8e7`](https://github.com/swapkit/wallets/commit/d68f8e7a674860f3dc190f1ab26ee2d816b715e8) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - @swapkit/helpers: 4.20.1 → 0.0.0
  - [#344](https://github.com/swapkit/sdk/pull/344) [`7f99d74`](https://github.com/swapkit/sdk/commit/7f99d74ec21d58d07b2cccc5b111f8fdae6c7afb) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **ESM-only packages.** CommonJS output (`.cjs`) and `require` export conditions have been removed; every package now ships ESM only (code-splitting stays enabled), with a uniform `{ default, types }` exports shape. `buildPackage` from `@swapkit/tools-builder` no longer emits CJS and the unused `esmOnly` option has been removed.
  - [#249](https://github.com/swapkit/sdk/pull/249) [`41505dc`](https://github.com/swapkit/sdk/commit/41505dc0f4f77dd301cfced063013efb6307b9bb) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Replace `@cosmjs/{amino,crypto,proto-signing,stargate}@0.39.0` with native `@swapkit/cosmos-signer` package. The new signer is ESM-native (no CJS↔ESM-only-noble breakage), uses only `@noble/curves`, `@noble/hashes`, `@scure/{base,bip32,bip39}` + `cosmjs-types` for proto encoders. **No `@cosmjs/*` runtime dependency.** (via @swapkit/toolboxes@5.0.0)
  - [#298](https://github.com/swapkit/sdk/pull/298) [`3017621`](https://github.com/swapkit/sdk/commit/3017621ee5c2da15550036853df74d81f59d6ffb) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Speed up `createTransaction` across toolboxes by removing serial and redundant network round-trips from the build path. Two techniques, both backward-compatible: (via @swapkit/toolboxes@5.0.0)
  - [#360](https://github.com/swapkit/sdk/pull/360) [`d6061d5`](https://github.com/swapkit/sdk/commit/d6061d58367cdf077acf60421a1e8b448363f486) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add HyperCore `sendAsset` payin support. (via @swapkit/toolboxes@5.0.0)
  - [#295](https://github.com/swapkit/sdk/pull/295) [`fd1d5d7`](https://github.com/swapkit/sdk/commit/fd1d5d7304eda3ff20c53b14d0eb5998fb6b8250) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Remove `ethers` and `@near-js/providers` from `@swapkit/helpers`. EVM address checksum/validation now uses an in-house EIP-55 implementation backed by `@noble/hashes`, ERC-20 symbol decoding reuses the existing dynamic-string ABI decoder, and NEAR token metadata is fetched via JSON-RPC through `RequestClient`. Public behaviour is preserved (ethers-parity semantics, including throw-on-bad-checksum). (via @swapkit/toolboxes@5.0.0)
  - [#353](https://github.com/swapkit/sdk/pull/353) [`2d00760`](https://github.com/swapkit/sdk/commit/2d0076010f56b843295fa814922b46385d3fc52b) Thanks [@towanTG](https://github.com/towanTG)! - Update generated token lists (prod and dev). Remove the hand-maintained hypercore token list and its `hype`/`hypercore` list names — the api serves no HYPE provider, so the documented exception from 4.4.0 is retired and static lists are again 100% provider-generated. (via @swapkit/toolboxes@5.0.0)
  - Update generated token lists. (via @swapkit/toolboxes@5.0.0)
  - [#354](https://github.com/swapkit/sdk/pull/354) [`8d21eef`](https://github.com/swapkit/sdk/commit/8d21eefe8a5379347a6a9b92978b0336e1a155a4) Thanks [@towanTG](https://github.com/towanTG)! - Refresh generated token lists (prod and dev) — dev flashnet now carries the HyperEVM assets (`HYPEREVM.HYPE`, `USDC`, `USDe`, `USDT0`) alongside `HYPE.USDC`. Lists mirror provider output verbatim; no identifiers are filtered. (via @swapkit/toolboxes@5.0.0)
  - @swapkit/helpers: 0.0.0
  - [#335](https://github.com/swapkit/sdk/pull/335) [`d724200`](https://github.com/swapkit/sdk/commit/d7242000b765b5090013740dab893960bee1744c) Thanks [@towanTG](https://github.com/towanTG)! - Support the Zcash NU6.3 "Ironwood" network upgrade (mainnet activation at block 3,428,143, ~2026-07-28; testnet activated 2026-07-01). (via @swapkit/utxo-signer@2.3.0)
  - Update generated token lists. (via @swapkit/toolboxes@4.28.0)
  - [#340](https://github.com/swapkit/sdk/pull/340) [`13fc5d3`](https://github.com/swapkit/sdk/commit/13fc5d399e7bd3cf0b64326c0b97066a22ff8a2e) Thanks [@towanTG](https://github.com/towanTG)! - Load environment-specific static assets and add the SwapKit token search endpoint. (via @swapkit/helpers@4.20.0)
  - [#338](https://github.com/swapkit/sdk/pull/338) [`b93b9cd`](https://github.com/swapkit/sdk/commit/b93b9cd04730e728cb2c9de0b7e1e19a0951e46b) Thanks [@towanTG](https://github.com/towanTG)! - Allow already-fetched Aleo records to be passed directly to `unshield({ records })` as an alternative to the transaction-scoped `unshield({ transactionId })` form. Callers that fetch records for display (e.g. a wallet UI showing shielded balances from known swap-delivery transactions via `getRecords`) can unshield those exact records without a second lookup. Spent records are filtered out; the split/fee-record/prove/broadcast flow and the `splitTransactionId` resume semantics are unchanged. (via @swapkit/toolboxes@4.27.0)
  - Update generated token lists. (via @swapkit/tokens@4.4.1)
  - Update generated token lists. (via @swapkit/helpers@5.0.0)
  - Update generated token lists. (via @swapkit/helpers@4.20.1)

- [#65](https://github.com/swapkit/wallets/pull/65) [`4c8dcda`](https://github.com/swapkit/wallets/commit/4c8dcda7ff06aaa6c0a053b82ed81e8b5a3d221f) Thanks [@towanTG](https://github.com/towanTG)! - Enable WalletConnect direct signing support for Cosmos, Kujira, Maya, Near, THORChain, and Tron.

- [#133](https://github.com/swapkit/wallets/pull/133) [`14374d1`](https://github.com/swapkit/wallets/commit/14374d120f31e41a54786aa3d5e2e014b6f71b77) Thanks [@towanTG](https://github.com/towanTG)! - Derive WalletConnect direct-signing support from the approved session methods and accounts.

- Updated dependencies [[`90ac313`](https://github.com/swapkit/wallets/commit/90ac313d36aa9f81588fd7aa76486193c55ead42), [`d68f8e7`](https://github.com/swapkit/wallets/commit/d68f8e7a674860f3dc190f1ab26ee2d816b715e8), [`90ac313`](https://github.com/swapkit/wallets/commit/90ac313d36aa9f81588fd7aa76486193c55ead42)]:
  - @swapkit/wallet-extensions@4.5.29
  - @swapkit/wallet-hardware@4.9.31

## 4.10.0

### Minor Changes

- [#130](https://github.com/swapkit/wallets/pull/130) [`c02857f`](https://github.com/swapkit/wallets/commit/c02857ffefa521f62be32fc6700f78b773740ffe) Thanks [@towanTG](https://github.com/towanTG)! - Enable Hypercore (HYPE) on the keystore wallet. HyperEVM was already covered via `EVMChains`; `Chain.Hype` is now listed in `supportedChains` and `directSigningSupport`, so `connectKeystore` no longer filters it out.

## 4.9.4

### Patch Changes

- [#128](https://github.com/swapkit/wallets/pull/128) [`0a6e87e`](https://github.com/swapkit/wallets/commit/0a6e87e28ee74e617f5a7b8ecf5144e368501a90) Thanks [@0xepicode](https://github.com/0xepicode)! - Fix WalletConnect EVM swaps always failing with "no transaction hash": eth_sendTransaction over WalletConnect resolves with the raw tx hash string, but the signer returned it cast as an ethers TransactionResponse, so callers reading `.hash` got `undefined` even though the wallet had already broadcast the transaction. The signer now wraps the hash (normalizing a missing 0x prefix) in a TransactionResponse-shaped object. Also corrects the `signTypedData` unsupported-method error to report `signTypedData` instead of `signTransaction`.

## 4.9.3

### Patch Changes

- [#125](https://github.com/swapkit/wallets/pull/125) [`6d704c8`](https://github.com/swapkit/wallets/commit/6d704c8ce8e42d5f828bd017058796ded9e867e0) Thanks [@towanTG](https://github.com/towanTG)! - Fix Trezor Zcash serialized-tx fallback signing rejecting transactions after the NU6.3 "Ironwood" network upgrade: the consensus branch id is now taken dynamically from the transaction (`tx.consensusBranchId`) instead of a hardcoded `ZcashConsensusBranchId.NU6`, matching the PCZT signing path. (via @swapkit/wallet-hardware@4.9.30)

## 4.9.2

### Patch Changes

- [#123](https://github.com/swapkit/wallets/pull/123) [`5948313`](https://github.com/swapkit/wallets/commit/59483130c1e550e8cb18753c6c0dbea80a0ddbfe) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#335](https://github.com/swapkit/sdk/pull/335) [`d724200`](https://github.com/swapkit/sdk/commit/d7242000b765b5090013740dab893960bee1744c) Thanks [@towanTG](https://github.com/towanTG)! - Support the Zcash NU6.3 "Ironwood" network upgrade (mainnet activation at block 3,428,143, ~2026-07-28; testnet activated 2026-07-01). (via @swapkit/toolboxes@4.28.0)
  - Update generated token lists. (via @swapkit/toolboxes@4.28.0)
  - Update generated token lists. (via @swapkit/tokens@4.4.1)
  - Update generated token lists. (via @swapkit/helpers@4.20.1)

- Updated dependencies [[`5948313`](https://github.com/swapkit/wallets/commit/59483130c1e550e8cb18753c6c0dbea80a0ddbfe)]:
  - @swapkit/wallet-extensions@4.5.28
  - @swapkit/wallet-hardware@4.9.29

## 4.9.1

### Patch Changes

- [#120](https://github.com/swapkit/wallets/pull/120) [`67e51a3`](https://github.com/swapkit/wallets/commit/67e51a3adfcd9bda5ceb3fb5e8aed9b9f316bbe5) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#340](https://github.com/swapkit/sdk/pull/340) [`13fc5d3`](https://github.com/swapkit/sdk/commit/13fc5d399e7bd3cf0b64326c0b97066a22ff8a2e) Thanks [@towanTG](https://github.com/towanTG)! - Load environment-specific static assets and add the SwapKit token search endpoint. (via @swapkit/helpers@4.20.0)

- Updated dependencies [[`67e51a3`](https://github.com/swapkit/wallets/commit/67e51a3adfcd9bda5ceb3fb5e8aed9b9f316bbe5)]:
  - @swapkit/wallet-extensions@4.5.27
  - @swapkit/wallet-hardware@4.9.28

## 4.9.0

### Minor Changes

- [#118](https://github.com/swapkit/wallets/pull/118) [`8898bc2`](https://github.com/swapkit/wallets/commit/8898bc2cdd2bac094c8d7e197142619d6fd2becd) Thanks [@towanTG](https://github.com/towanTG)! - Enable Aleo for keystore wallets: `Chain.Aleo` joins `supportedChains` and `directSigningSupport` (derivation was already available in `@swapkit/wallet-keystore`; Aleo uses a 4-element hardened path like Solana). Also hardens `connectKeystore`: chain derivations now run with `Promise.allSettled`, so one failing chain no longer aborts the whole connect — failed chains are skipped with a logged error, and the connect only rejects when every requested chain fails.

## 4.8.32

### Patch Changes

- [#116](https://github.com/swapkit/wallets/pull/116) [`83cc493`](https://github.com/swapkit/wallets/commit/83cc49378a19588b49f4fe370c096f8f053969fd) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#338](https://github.com/swapkit/sdk/pull/338) [`b93b9cd`](https://github.com/swapkit/sdk/commit/b93b9cd04730e728cb2c9de0b7e1e19a0951e46b) Thanks [@towanTG](https://github.com/towanTG)! - Allow already-fetched Aleo records to be passed directly to `unshield({ records })` as an alternative to the transaction-scoped `unshield({ transactionId })` form. Callers that fetch records for display (e.g. a wallet UI showing shielded balances from known swap-delivery transactions via `getRecords`) can unshield those exact records without a second lookup. Spent records are filtered out; the split/fee-record/prove/broadcast flow and the `splitTransactionId` resume semantics are unchanged. (via @swapkit/toolboxes@4.27.0)

- Updated dependencies [[`83cc493`](https://github.com/swapkit/wallets/commit/83cc49378a19588b49f4fe370c096f8f053969fd)]:
  - @swapkit/wallet-extensions@4.5.26
  - @swapkit/wallet-hardware@4.9.27

## 4.8.31

### Patch Changes

- [#114](https://github.com/swapkit/wallets/pull/114) [`a5b2da2`](https://github.com/swapkit/wallets/commit/a5b2da283f8c4175258361b179734953c8400833) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#336](https://github.com/swapkit/sdk/pull/336) [`82ddf32`](https://github.com/swapkit/sdk/commit/82ddf329eba718c23239bdea60dc070f4c8b4b34) Thanks [@towanTG](https://github.com/towanTG)! - Upgrade `@stellar/stellar-sdk` from 15.1.0 to 16.1.0 to fix Stellar in browser bundles. v15 mapped the `browser` export condition to a minified UMD bundle, so bundlers like Vite resolved a namespace without named exports — every lazy `const { Keypair } = await import("@stellar/stellar-sdk")` yielded `undefined` in the browser. The fallout was silent: XLM keystore wallets registered with an empty address, `getBalance` failed with `toolbox_stellar_account_not_found` without a Horizon call ever firing, and transaction signing (including the trustline approval flow) was broken in web apps, while Node/Bun (and therefore all tests) resolved the `default` condition and worked. v16 ships native ESM with no `browser` condition, restoring correct named-export resolution everywhere. No SwapKit API changes. (via @swapkit/toolboxes@4.26.1)
  - Update generated token lists. (via @swapkit/toolboxes@4.26.1)
  - Update generated token lists. (via @swapkit/tokens@4.3.5)
  - Update generated token lists. (via @swapkit/helpers@4.19.1)

- Updated dependencies [[`a5b2da2`](https://github.com/swapkit/wallets/commit/a5b2da283f8c4175258361b179734953c8400833)]:
  - @swapkit/wallet-extensions@4.5.25
  - @swapkit/wallet-hardware@4.9.26

## 4.8.30

### Patch Changes

- [#112](https://github.com/swapkit/wallets/pull/112) [`e84d7bb`](https://github.com/swapkit/wallets/commit/e84d7bb684a8d3303b9793b99f2d9635d81d6927) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#332](https://github.com/swapkit/sdk/pull/332) [`d099d5f`](https://github.com/swapkit/sdk/commit/d099d5f95289e25a053cb0575f464c18419eebf0) Thanks [@towanTG](https://github.com/towanTG)! - `approveAssetValue` and `isAssetValueApproved` take **either the route or an explicit assetValue + spender/plugin address** — a route carries everything: the approval subject (a Stellar trustline belongs to the buy asset; an EVM allowance covers `sellAsset`/`sellAmount`), the spender (`meta.approvalAddress`), and the plugin (resolved the same way `swap()` resolves it: swapkit-routed providers and direct-signing wallets go to the swapkit plugin, everything else by the route's provider).
  - [#331](https://github.com/swapkit/sdk/pull/331) [`f740a74`](https://github.com/swapkit/sdk/commit/f740a742a0cf879b4e56bb73647d21642bc22e9d) Thanks [@towanTG](https://github.com/towanTG)! - Add client-side support for the Stellar trustline approval flow: swap response types model the `approvalTx` union (EVM | Stellar changeTrust XDR) and `nextActions`, `approveAssetValue`/`isAssetValueApproved` switch between EVM allowances and Stellar trustlines (checking via the new Stellar toolbox `hasTrustline({ address, assetValue })`, approving by signing the API-provided changeTrust XDR with the destination wallet). The swap method itself is unchanged — integrators approve first, re-fetch the route, then swap. (via @swapkit/helpers@4.19.0)
  - Update generated token lists. (via @swapkit/helpers@4.19.0)
  - [#329](https://github.com/swapkit/sdk/pull/329) [`55d9edc`](https://github.com/swapkit/sdk/commit/55d9edcc603e0139588c905e41a59eaaa3275cda) Thanks [@towanTG](https://github.com/towanTG)! - Update NEAR provider token list: add Stellar assets (XLM.XLM, XLM.USDC) and latest NEAR-intents listings (SWEAT, GMX, KAITO, AAVE, LINK, UNI, and more); remove BTC.BTC(OMNI) (via @swapkit/helpers@4.19.0)
  - [#319](https://github.com/swapkit/sdk/pull/319) [`67445d1`](https://github.com/swapkit/sdk/commit/67445d13c963492bbe4283f098b959de010ed0a7) Thanks [@towanTG](https://github.com/towanTG)! - Add Aleo chain metadata, assets, public-balance support, HD derivation, public transfers, fee estimates, broadcasting, transaction status, and keystore/server registration.
  - [#328](https://github.com/swapkit/sdk/pull/328) [`0794dd0`](https://github.com/swapkit/sdk/commit/0794dd0d92a4ab1808c42069d483b91e5ae35f4a) Thanks [@towanTG](https://github.com/towanTG)! - Aleo review follow-up: surface `splitTransactionId` in unshield failure errors so an interrupted unshield is resumable, treat a 404 on the serial-number lookup as the authoritative unspent answer across RPC failover, filter record extraction to `credits.aleo` in `getRecords`, reject toolbox params carrying both a phrase and an external signer (`toolbox_aleo_conflicting_signers`), validate `feeRecordCredits`, and throw a clear `toolbox_aleo_no_rpc_urls` error when no RPC URL is configured. (via @swapkit/toolboxes@4.25.0)
  - [#325](https://github.com/swapkit/sdk/pull/325) [`88aa0cc`](https://github.com/swapkit/sdk/commit/88aa0cc308af1010e5632a7fd9136e43ddbed6a4) Thanks [@paz-ts](https://github.com/paz-ts)! - toSignificant no longer corrupts values with long decimal parts: leading zeros are stripped as a string instead of through Number.parseInt, whose float round-trip rendered full-precision balances on 24-decimal chains like NEAR with two decimal points ("0.0003.2238") and silently lost digits past 2^53 on 18-decimal chains. (via @swapkit/toolboxes@4.25.0)
  - Update generated token lists. (via @swapkit/toolboxes@4.25.0)
  - [#306](https://github.com/swapkit/sdk/pull/306) [`be7e885`](https://github.com/swapkit/sdk/commit/be7e885d3779005b4a2e2e4d6560b2a1031994a3) Thanks [@towanTG](https://github.com/towanTG)! - Update generated token lists and preserve Maya address prefixes when signing THOR/Maya Amino messages. (via @swapkit/toolboxes@4.24.1)
  - [#324](https://github.com/swapkit/sdk/pull/324) [`9641c5d`](https://github.com/swapkit/sdk/commit/9641c5d55b12e7e7263f4ef4d1c276eff9c866a9) Thanks [@towanTG](https://github.com/towanTG)! - Sweep hardening from post-merge adversarial review: EVM sweeps fail closed when the near-final gas probe is unaffordable instead of broadcasting with an under-validated gas limit; clamped Sui sweep budgets are dry-run verified so dust wallets cannot burn their balance on an insufficient budget; native TON sweeps throw the shared sweep guard for empty wallets; NEAR token-sweep gas shortfalls use the standard sweep error key. (via @swapkit/toolboxes@4.24.1)
  - Update generated token lists. (via @swapkit/toolboxes@4.24.1)
  - [#311](https://github.com/swapkit/sdk/pull/311) [`d787a38`](https://github.com/swapkit/sdk/commit/d787a38c6c96f36afde3964957409f4b2e4356a3) Thanks [@towanTG](https://github.com/towanTG)! - Add a `sweep` flag to `createTransaction` and `transfer` across all toolboxes. For native/gas assets, sweep sends the maximum spendable amount while keeping the sender account alive (fees, reserves, rent, existential deposits, and storage stakes are reserved per chain); for tokens, sweep resolves the full token balance. Also fixes Starknet balance decoding (uint256 halves order and decimals), the shared `GenericCreateTransactionParams` Omit, and the Chainflip EIP-7702 authorization signature type. (via @swapkit/helpers@4.17.0)
  - Update generated token lists. (via @swapkit/tokens@4.3.4)
  - Update generated token lists. (via @swapkit/tokens@4.3.3)
  - Update generated token lists. (via @swapkit/tokens@4.3.2)
  - Update generated token lists. (via @swapkit/helpers@4.18.0)
  - Update generated token lists. (via @swapkit/helpers@4.17.1)

- Updated dependencies [[`e84d7bb`](https://github.com/swapkit/wallets/commit/e84d7bb684a8d3303b9793b99f2d9635d81d6927)]:
  - @swapkit/wallet-extensions@4.5.24
  - @swapkit/wallet-hardware@4.9.25

## 4.8.29

### Patch Changes

- [#109](https://github.com/swapkit/wallets/pull/109) [`8a29aa8`](https://github.com/swapkit/wallets/commit/8a29aa817cff49ac2dac73fc8af055e64b080012) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#317](https://github.com/swapkit/sdk/pull/317) [`41978a5`](https://github.com/swapkit/sdk/commit/41978a5601851ff5a72cb2a59495294dd04059a2) Thanks [@towanTG](https://github.com/towanTG)! - Replace dead THORChain default endpoints (thorchain.network, Nine Realms) with the official Liquify public gateway (gateway.liquify.com) for THORNode API, Tendermint RPC and Midgard (via @swapkit/helpers@4.16.2)
  - [#315](https://github.com/swapkit/sdk/pull/315) [`b42ef37`](https://github.com/swapkit/sdk/commit/b42ef37d2510ffa6ffaf5f9e36ad13fa4881bbf7) Thanks [@towanTG](https://github.com/towanTG)! - Rename Robinhood Chain string identifier from RBH to HOOD. `Chain.Robinhood` now equals `"HOOD"`, the gas asset identifier is `HOOD.ETH`, and the EVM toolbox export is `HOODToolbox` (previously `RBHToolbox`). Chain ID (4663) and all other chain config values are unchanged. Anyone consuming the short-lived `"RBH"` string or `RBHToolbox` export from 4.16.0 must switch to `"HOOD"` / `HOODToolbox`. (via @swapkit/toolboxes@4.23.0)
  - [#313](https://github.com/swapkit/sdk/pull/313) [`d800a41`](https://github.com/swapkit/sdk/commit/d800a41b60219f2e792fd9e68761b4ae87240d4c) Thanks [@towanTG](https://github.com/towanTG)! - Add support for Robinhood Chain (RBH) — an Ethereum-compatible Arbitrum Orbit L2 (chain ID 4663) with ETH as the native gas token. Includes chain config, EVM toolbox (RBHToolbox), gas asset resolution (RBH.ETH), wallet network params, and explorer URLs via Blockscout. Default RPC is the public endpoint; production apps should configure a provider endpoint (e.g. QuickNode robinhood-mainnet) via SKConfig.setRpcUrl. (via @swapkit/helpers@4.16.0)
  - [#308](https://github.com/swapkit/sdk/pull/308) [`e83807a`](https://github.com/swapkit/sdk/commit/e83807a134cd844a2d6133444112142447918bab) Thanks [@towanTG](https://github.com/towanTG)! - Handle Stellar routes in the SwapKit plugin swap dispatch: decode the base64 transaction envelope XDR from the swap response and sign-and-broadcast it via the connected wallet. (via @swapkit/plugins@4.6.58)
  - [#309](https://github.com/swapkit/sdk/pull/309) [`2cbca65`](https://github.com/swapkit/sdk/commit/2cbca65b786d9fb7e188b1fff36107887e963d3c) Thanks [@towanTG](https://github.com/towanTG)! - Return reserve-aware XLM balances, preserve Stellar issuer casing, and support USDC payments and trustline transactions. (via @swapkit/plugins@4.6.58)
  - Validate Zcash Sprout, Sapling, and unified addresses while keeping transaction creation limited to transparent addresses. (via @swapkit/toolboxes@4.20.2)
  - Validate Zcash Sprout, Sapling, and unified addresses while keeping transaction creation limited to transparent addresses.

- Updated dependencies [[`8a29aa8`](https://github.com/swapkit/wallets/commit/8a29aa817cff49ac2dac73fc8af055e64b080012)]:
  - @swapkit/wallet-extensions@4.5.23
  - @swapkit/wallet-hardware@4.9.24

## 4.8.28

### Patch Changes

- [#106](https://github.com/swapkit/wallets/pull/106) [`dbd9bd4`](https://github.com/swapkit/wallets/commit/dbd9bd48b205d06f5d679fe133d44b397d88cbe9) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - Accept base-10 and hex integer EVM-compatible transaction values, expose shared value parsing helpers, and add TRON/TON quote tx types.
  - [#294](https://github.com/swapkit/sdk/pull/294) [`01a1d86`](https://github.com/swapkit/sdk/commit/01a1d869ec879ee80f4118719d7746c1b4f8e9bf) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Leaner published bundles: externalize sibling `@swapkit/*` workspace packages and enable ESM code-splitting for every package (builder change in `@swapkit/tools-builder`).
  - [#299](https://github.com/swapkit/sdk/pull/299) [`78d430d`](https://github.com/swapkit/sdk/commit/78d430df03f86dfe2cea5dd4bdc5884de5ba1529) Thanks [@towanTG](https://github.com/towanTG)! - Fail TRC-20 transaction creation when both Tron energy probes fail instead of falling back to a hardcoded 65k energy estimate. (via @swapkit/toolboxes@4.20.0)
  - Accept base-10 and hex integer EVM-compatible transaction values, expose shared value parsing helpers, and add TRON/TON quote tx types. (via @swapkit/helpers@4.15.3)

- Updated dependencies [[`dbd9bd4`](https://github.com/swapkit/wallets/commit/dbd9bd48b205d06f5d679fe133d44b397d88cbe9)]:
  - @swapkit/wallet-extensions@4.5.22
  - @swapkit/wallet-hardware@4.9.23

## 4.8.27

### Patch Changes

- Updated dependencies [[`ce62c4d`](https://github.com/swapkit/wallets/commit/ce62c4d952760117ee2fa4def058b51bf47f0ce4), [`ce62c4d`](https://github.com/swapkit/wallets/commit/ce62c4d952760117ee2fa4def058b51bf47f0ce4)]:
  - @swapkit/wallet-extensions@4.5.21
  - @swapkit/wallet-hardware@4.9.22

## 4.8.26

### Patch Changes

- [#99](https://github.com/swapkit/wallets/pull/99) [`5bdec3a`](https://github.com/swapkit/wallets/commit/5bdec3ab5f3ae14010e34c902631f952fd23e219) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#290](https://github.com/swapkit/sdk/pull/290) [`4e7d2d7`](https://github.com/swapkit/sdk/commit/4e7d2d72b4c1254d16a8a6084843bd49d0795b3b) Thanks [@olegpetroveth](https://github.com/olegpetroveth)! - Add TON native balance sweep. `createTransaction`/`transfer` accept a `sweep` flag that sets the `CARRY_ALL_REMAINING_BALANCE | IGNORE_ERRORS` send mode so the wallet sends its full balance minus fees. `TONTransactionMessage` gains an optional `sendMode` override (read per-transfer from the first message by `sign`/`estimateTransactionFee`). Sweep is native-only; jetton sweeps throw. (via @swapkit/toolboxes@4.19.0)
  - [#288](https://github.com/swapkit/sdk/pull/288) [`3172029`](https://github.com/swapkit/sdk/commit/3172029e6349e82b128719a640604ef89e4645ab) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add Linea (`59144`) and Plasma (`9745`) EVM chains: chain/chainId enums, chain configs, and EVM toolbox wiring. (via @swapkit/toolboxes@4.18.0)
  - [#247](https://github.com/swapkit/sdk/pull/247) [`f3888bf`](https://github.com/swapkit/sdk/commit/f3888bf4695cdef3353557f2494034acc178c67d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Bump `@aptos-labs/ts-sdk` from 1.34.0 to 7.0.1. v7 is ESM-only and requires Node 22+. Adds two `AptosConfig` parameters required by v7: `network: Network.MAINNET` (custom endpoints now require an explicit network) and `clientConfig: { http2: false }` (Bun's HTTP/2 client isn't mature; v7 warns at construction otherwise). No public API change in our usage. (via @swapkit/toolboxes@4.18.0)
  - [#287](https://github.com/swapkit/sdk/pull/287) [`19133e3`](https://github.com/swapkit/sdk/commit/19133e3c212cb0a8854698dc041b5487b9790175) Thanks [@ochhii1337](https://github.com/ochhii1337)! - Allow handling for hex strings in Tron toolbox memos (via @swapkit/toolboxes@4.18.0)
  - [#278](https://github.com/swapkit/sdk/pull/278) [`02cec19`](https://github.com/swapkit/sdk/commit/02cec190fa5688a75be4ec00d9fdf33f871a7962) Thanks [@towanTG](https://github.com/towanTG)! - Add `localMode` to SKConfig for routing quote and swap requests to locally running API services. When enabled, quote requests go to `http://localhost:3000` and swap requests to `http://localhost:3001` by default (both configurable via `quoteUrl`/`swapUrl`), while all other endpoints keep using the configured `apiUrl`. (via @swapkit/helpers@4.15.0)
  - [#277](https://github.com/swapkit/sdk/pull/277) [`731e9c1`](https://github.com/swapkit/sdk/commit/731e9c18dfa8bb9b289699a9baee8456d4e4ad30) Thanks [@GiMa-SwapKit](https://github.com/GiMa-SwapKit)! - Optimize Sui `createTransaction` by setting gas price, gas budget, and gas payment refs before building transactions, reducing internal Sui SDK RPC round trips for native and token transfers. (via @swapkit/toolboxes@4.17.6)

- Updated dependencies [[`e6522af`](https://github.com/swapkit/wallets/commit/e6522af679657a1c34878b29aa8f4cdb8dbd4e43), [`5bdec3a`](https://github.com/swapkit/wallets/commit/5bdec3ab5f3ae14010e34c902631f952fd23e219)]:
  - @swapkit/wallet-extensions@4.5.20
  - @swapkit/wallet-hardware@4.9.21

## 4.8.25

### Patch Changes

- [#91](https://github.com/swapkit/wallets/pull/91) [`833d967`](https://github.com/swapkit/wallets/commit/833d967d7b5dbd492b88e5161356132be2dbe3fd) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#274](https://github.com/swapkit/sdk/pull/274) [`d0a20af`](https://github.com/swapkit/sdk/commit/d0a20afe503343174c792a74f20102d9d06baa64) Thanks [@towanTG](https://github.com/towanTG)! - Ship `CHANGELOG.md` in the published package. Each package now lists `CHANGELOG.md` in its `files`, so the changelog ships in the npm tarball alongside `dist/`. Consumers (e.g. the wallets release tooling) can read the underlying SDK changes directly from `node_modules` instead of fetching them from the private GitHub repo.
  - [#272](https://github.com/swapkit/sdk/pull/272) [`5708090`](https://github.com/swapkit/sdk/commit/57080902b1a377dc5f2dd1c99101da0f5ab63de2) Thanks [@towanTG](https://github.com/towanTG)! - Prefer a user-configured TON RPC URL (via SKConfig) over the Orbs-discovered endpoint. Previously the TON toolbox always used Orbs and only fell back to the configured URL when Orbs failed, so a configured endpoint was ignored. Orbs auto-discovery remains the default when no TON RPC URL is configured (the chain-config default is empty). (via @swapkit/toolboxes@4.17.4)
  - [#269](https://github.com/swapkit/sdk/pull/269) [`d62628e`](https://github.com/swapkit/sdk/commit/d62628ec4e3791cfff7844720a87918db6494749) Thanks [@towanTG](https://github.com/towanTG)! - Resolve the Sui client RPC endpoint via getRPCUrl(Chain.Sui) so SKConfig-configured URLs are respected, instead of hardcoding the @mysten/sui public fullnode. (via @swapkit/toolboxes@4.17.3)
  - [#271](https://github.com/swapkit/sdk/pull/271) [`fe7a345`](https://github.com/swapkit/sdk/commit/fe7a3455b1e5d3123aeb59705f85f66220899960) Thanks [@towanTG](https://github.com/towanTG)! - Resolve the Sui client RPC endpoint with getRPCUrlSync (configured URL, no network health-check) instead of getRPCUrl, which could throw helpers_chain_rpc_connection_failed when the health-check failed. (via @swapkit/toolboxes@4.17.3)

- Updated dependencies [[`833d967`](https://github.com/swapkit/wallets/commit/833d967d7b5dbd492b88e5161356132be2dbe3fd)]:
  - @swapkit/wallet-extensions@4.5.19
  - @swapkit/wallet-hardware@4.9.20

## 4.8.24

### Patch Changes

- [#89](https://github.com/swapkit/wallets/pull/89) [`30cc7ff`](https://github.com/swapkit/wallets/commit/30cc7ff52de4481159be19a9b9c99d85fce24020) Thanks [@towanTG](https://github.com/towanTG)! - Bump SwapKit runtime dependencies to the latest published versions.

- Updated dependencies [[`30cc7ff`](https://github.com/swapkit/wallets/commit/30cc7ff52de4481159be19a9b9c99d85fce24020)]:
  - @swapkit/wallet-hardware@4.9.19
  - @swapkit/wallet-extensions@4.5.18

## 4.8.23

### Patch Changes

- [#82](https://github.com/swapkit/wallets/pull/82) [`198943e`](https://github.com/swapkit/wallets/commit/198943e244b02bde58d20054da710a5e4943190c) Thanks [@towanTG](https://github.com/towanTG)! - Bump SwapKit runtime dependencies to the latest published versions.

- Updated dependencies [[`198943e`](https://github.com/swapkit/wallets/commit/198943e244b02bde58d20054da710a5e4943190c)]:
  - @swapkit/wallet-hardware@4.9.18
  - @swapkit/wallet-extensions@4.5.17

## 4.8.22

### Patch Changes

- Updated dependencies [[`e02506a`](https://github.com/swapkit/wallets/commit/e02506a46f206844d307a66c20d23656f9795091)]:
  - @swapkit/wallet-hardware@4.9.17

## 4.8.21

### Patch Changes

- [`888e661`](https://github.com/swapkit/wallets/commit/888e661b9a73899bbf5e096a1664d2b7d44d8800) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Broadcast Trezor's exact serialized Zcash transfer transaction instead of reserializing through the toolbox.

- Updated dependencies [[`888e661`](https://github.com/swapkit/wallets/commit/888e661b9a73899bbf5e096a1664d2b7d44d8800)]:
  - @swapkit/wallet-hardware@4.9.16

## 4.8.20

### Patch Changes

- Updated dependencies [[`7d6830d`](https://github.com/swapkit/wallets/commit/7d6830da9f6cd9eb0fba47486d4c281e8dcefd7f)]:
  - @swapkit/wallet-hardware@4.9.15

## 4.8.19

### Patch Changes

- [#71](https://github.com/swapkit/wallets/pull/71) [`abb3269`](https://github.com/swapkit/wallets/commit/abb32696836fad55dfbf6ab067611c797add1125) Thanks [@towanTG](https://github.com/towanTG)! - Bump published SwapKit dependencies to the latest release set.

- [#73](https://github.com/swapkit/wallets/pull/73) [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3) Thanks [@towanTG](https://github.com/towanTG)! - Bump published SwapKit dependencies to the latest release set.

- [#73](https://github.com/swapkit/wallets/pull/73) [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3) Thanks [@towanTG](https://github.com/towanTG)! - Pass previous transaction refs into Trezor serialized UTXO signing and force web connect mode on localhost.

- Updated dependencies [[`abb3269`](https://github.com/swapkit/wallets/commit/abb32696836fad55dfbf6ab067611c797add1125), [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3), [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3)]:
  - @swapkit/wallet-extensions@4.5.16
  - @swapkit/wallet-hardware@4.9.14

## 4.8.18

### Patch Changes

- [`ab59810`](https://github.com/swapkit/wallets/commit/ab5981024e748822c261882b1dc5cf51e3ddf1ab) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Fix Ledger EVM approval signing by reusing the Ledger transport during signing and parsing legacy EIP-155 signature values correctly. Also refresh SwapKit package dependencies used by the wallet packages.

- Updated dependencies [[`ab59810`](https://github.com/swapkit/wallets/commit/ab5981024e748822c261882b1dc5cf51e3ddf1ab)]:
  - @swapkit/wallet-extensions@4.5.15
  - @swapkit/wallet-hardware@4.9.13

## 4.8.17

### Patch Changes

- Updated dependencies [[`0f68485`](https://github.com/swapkit/wallets/commit/0f684855cd5b75759cf073bf29414fa5755ba1fa)]:
  - @swapkit/wallet-hardware@4.9.12

## 4.8.16

### Patch Changes

- Updated dependencies [[`b9bd479`](https://github.com/swapkit/wallets/commit/b9bd4796395e5a0120e1309b67c08a68d831998e)]:
  - @swapkit/wallet-extensions@4.5.14

## 4.8.15

### Patch Changes

- [#58](https://github.com/swapkit/wallets/pull/58) [`39128e4`](https://github.com/swapkit/wallets/commit/39128e42df687b3bb1d765ae149a8297afc16a1c) Thanks [@towanTG](https://github.com/towanTG)! - Enable Trezor DASH direct signing through the serialized UTXO signing path.

- Updated dependencies [[`39128e4`](https://github.com/swapkit/wallets/commit/39128e42df687b3bb1d765ae149a8297afc16a1c)]:
  - @swapkit/wallet-hardware@4.9.11

## 4.8.14

### Patch Changes

- Updated dependencies [[`232e0c0`](https://github.com/swapkit/wallets/commit/232e0c040087f639348dc2b237f586c246f9ca78)]:
  - @swapkit/wallet-extensions@4.5.13

## 4.8.13

### Patch Changes

- [#53](https://github.com/swapkit/wallets/pull/53) [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84) Thanks [@towanTG](https://github.com/towanTG)! - Request Ledger Litecoin account xpubs with the Litecoin xpub version so hardware address derivation can decode the key correctly.

- [#53](https://github.com/swapkit/wallets/pull/53) [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84) Thanks [@towanTG](https://github.com/towanTG)! - Add UTXO transfer intent extraction for extension wallets that can only sign and broadcast high-level transfer requests, enabling Vultisig BCH/DASH/DOGE/LTC, KeepKey BEX BTC/BCH/DASH/DOGE/LTC, and CTRL BCH/DOGE/LTC direct swap submission from provided UTXO transactions.

- Updated dependencies [[`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84), [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84), [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84)]:
  - @swapkit/wallet-hardware@4.9.10
  - @swapkit/wallet-extensions@4.5.12

## 4.8.12

### Patch Changes

- [#51](https://github.com/swapkit/wallets/pull/51) [`dd362ca`](https://github.com/swapkit/wallets/commit/dd362ca1c9597e39ac7ca573624f2e5cf0e3fb9c) Thanks [@towanTG](https://github.com/towanTG)! - Add CTRL THORChain and Maya sign-and-broadcast transaction support, resolve CTRL providers through both `window.ctrl` and documented `window.xfi` injections, send CTRL Bitcoin PSBT requests with the callback-compatible params shape, broadcast CTRL Bitcoin PSBTs through the extension without local finalization, and wire Ledger THORChain through the toolbox signer path.

- Updated dependencies [[`dd362ca`](https://github.com/swapkit/wallets/commit/dd362ca1c9597e39ac7ca573624f2e5cf0e3fb9c)]:
  - @swapkit/wallet-extensions@4.5.11
  - @swapkit/wallet-hardware@4.9.9

## 4.8.11

### Patch Changes

- [`ec5af35`](https://github.com/swapkit/wallets/commit/ec5af3585d793bcaa6abe61c1bf4b4d50d85953e) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Add default Trezor Connect manifest and WebUSB popup fallbacks, and fix wallet declaration builds after provider type updates.

- Updated dependencies [[`ec5af35`](https://github.com/swapkit/wallets/commit/ec5af3585d793bcaa6abe61c1bf4b4d50d85953e)]:
  - @swapkit/wallet-hardware@4.9.8
  - @swapkit/wallet-extensions@4.5.10

## 4.8.10

### Patch Changes

- Updated dependencies [[`6feb513`](https://github.com/swapkit/wallets/commit/6feb51351cc54514ba6362d790987cb3b77d0812)]:
  - @swapkit/wallet-hardware@4.9.7

## 4.8.9

### Patch Changes

- Updated dependencies [[`3c4e059`](https://github.com/swapkit/wallets/commit/3c4e05940bc735f95648e746dd706944294102b0)]:
  - @swapkit/wallet-hardware@4.9.6

## 4.8.8

### Patch Changes

- [#43](https://github.com/swapkit/wallets/pull/43) [`ccd24ef`](https://github.com/swapkit/wallets/commit/ccd24efef83af6b29f97e2cd8d39b78a24d491a0) Thanks [@towanTG](https://github.com/towanTG)! - Use workspace protocol for internal wallet package dependencies so changesets propagates version bumps from internal package releases.

## 4.8.7

### Patch Changes

- [`4499da0`](https://github.com/swapkit/wallets/commit/4499da06f6077b097e1c1d70906350ac764bfece) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - bump deps for all sk

- Updated dependencies [[`4499da0`](https://github.com/swapkit/wallets/commit/4499da06f6077b097e1c1d70906350ac764bfece)]:
  - @swapkit/wallet-extensions@4.5.8
  - @swapkit/wallet-hardware@4.9.5

## 4.8.6

### Patch Changes

- [#36](https://github.com/swapkit/wallets/pull/36) [`f2a042b`](https://github.com/swapkit/wallets/commit/f2a042b90f0c1ed41ed8ca931567fe360cb69f6e) Thanks [@ice-chillios](https://github.com/ice-chillios)! - bump deps

- Updated dependencies [[`f2a042b`](https://github.com/swapkit/wallets/commit/f2a042b90f0c1ed41ed8ca931567fe360cb69f6e)]:
  - @swapkit/wallet-extensions@4.5.7
  - @swapkit/wallet-hardware@4.9.3

## 4.8.5

### Patch Changes

- [#34](https://github.com/swapkit/wallets/pull/34) [`3104442`](https://github.com/swapkit/wallets/commit/31044425a5753c4436f806379d427d2aa3050158) Thanks [@towanTG](https://github.com/towanTG)! - Update shared `@swapkit/*` dependency ranges to the latest published versions used in this monorepo.

- Updated dependencies [[`3104442`](https://github.com/swapkit/wallets/commit/31044425a5753c4436f806379d427d2aa3050158), [`3104442`](https://github.com/swapkit/wallets/commit/31044425a5753c4436f806379d427d2aa3050158)]:
  - @swapkit/wallet-extensions@4.5.6
  - @swapkit/wallet-hardware@4.9.2

## 4.8.4

### Patch Changes

- [#31](https://github.com/swapkit/wallets/pull/31) [`ef5f220`](https://github.com/swapkit/wallets/commit/ef5f22005c99f71071205fa7b9b1820ace5a8c8c) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.20,@swapkit/toolboxes@4.15.7

- Updated dependencies [[`ef5f220`](https://github.com/swapkit/wallets/commit/ef5f22005c99f71071205fa7b9b1820ace5a8c8c)]:
  - @swapkit/wallet-extensions@4.5.5
  - @swapkit/wallet-hardware@4.9.1

## 4.8.3

### Patch Changes

- [#27](https://github.com/swapkit/wallets/pull/27) [`09e8bb6`](https://github.com/swapkit/wallets/commit/09e8bb63ad97f19504f4a1c19630eec4bc2f1dfe) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.19,@swapkit/toolboxes@4.15.6

- Updated dependencies [[`09e8bb6`](https://github.com/swapkit/wallets/commit/09e8bb63ad97f19504f4a1c19630eec4bc2f1dfe)]:
  - @swapkit/wallet-extensions@4.5.4
  - @swapkit/wallet-hardware@4.8.4

## 4.8.2

### Patch Changes

- [#25](https://github.com/swapkit/wallets/pull/25) [`81053d0`](https://github.com/swapkit/wallets/commit/81053d0a35fb9170e87bd38128f23d6a666621f6) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.18,@swapkit/toolboxes@4.15.5

- Updated dependencies [[`81053d0`](https://github.com/swapkit/wallets/commit/81053d0a35fb9170e87bd38128f23d6a666621f6)]:
  - @swapkit/wallet-extensions@4.5.3
  - @swapkit/wallet-hardware@4.8.3

## 4.8.1

### Patch Changes

- [`851cbdc`](https://github.com/swapkit/wallets/commit/851cbdcb15500e673c56fedacd7f473f7887b9db) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Publish TypeScript sources alongside dist output so Bun source export conditions resolve in published packages.

- Updated dependencies [[`851cbdc`](https://github.com/swapkit/wallets/commit/851cbdcb15500e673c56fedacd7f473f7887b9db)]:
  - @swapkit/wallet-extensions@4.5.2
  - @swapkit/wallet-hardware@4.8.2

## 4.8.0

### Minor Changes

- [#21](https://github.com/swapkit/wallets/pull/21) [`159098d`](https://github.com/swapkit/wallets/commit/159098d3acbf75e0739115dab7fbe0ad17b17dd2) Thanks [@towanTG](https://github.com/towanTG)! - Add account-aware UTXO HD discovery methods for hardware wallets. Ledger, Trezor, and KeepKey now expose `getExtendedPublicKeyInfo`, account-aware `deriveAddressAtIndex`, and batched `deriveAddresses`, while dependencies are bumped to the SDK versions that provide shared UTXO HD helpers.

### Patch Changes

- [#19](https://github.com/swapkit/wallets/pull/19) [`f181e26`](https://github.com/swapkit/wallets/commit/f181e26a24861d5b08284c583ab85e9fcfdd2008) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.13,@swapkit/toolboxes@4.15.0

- Updated dependencies [[`f181e26`](https://github.com/swapkit/wallets/commit/f181e26a24861d5b08284c583ab85e9fcfdd2008), [`159098d`](https://github.com/swapkit/wallets/commit/159098d3acbf75e0739115dab7fbe0ad17b17dd2), [`e87714a`](https://github.com/swapkit/wallets/commit/e87714a6e48aeff85674b7647b7b1a2943969b6b)]:
  - @swapkit/wallet-extensions@4.5.1
  - @swapkit/wallet-hardware@4.8.0

## 4.7.0

### Minor Changes

- [#17](https://github.com/swapkit/wallets/pull/17) [`5a5a117`](https://github.com/swapkit/wallets/commit/5a5a11738b1c8a2fd08fc571cc2156947ee05bd0) Thanks [@towanTG](https://github.com/towanTG)! - Per-wallet `directSigningSupport` mappings for the V3 swap flow

  - Bump `@swapkit/wallet-core` to `^4.2.0` and delete the duplicated local `core.ts` files in `wallets`, `wallet-extensions`, and `wallet-hardware` — every wallet module now imports `createWallet` / `getWalletSupportedChains` from `@swapkit/wallet-core` directly.
  - Stamp `directSigningSupport: Partial<Record<Chain, boolean>>` on every `createWallet({...})` call so the SDK can decide V3 routing per (wallet, chain) without consulting a central map.
  - Wire two real signers as part of the rollout:
    - **Xaman / Ripple** — `submitXamanPayload` now exposes the signed `hex` blob and accepts `{ submit: false }`; a new `ChainSigner` wraps `xumm.payload.createAndSubscribe` and is passed to `getRippleToolbox({ signer })`, unblocking V3 for XRPL.
    - **Ledger / Cosmos Hub** — pass the existing `CosmosLedger` (already an `OfflineAminoSigner`) into `getCosmosToolbox(Chain.Cosmos, { signer })`, unblocking V3 for ATOM. Bespoke `transfer` retained for back-compat.
  - BitGet Cosmos: switch `getOfflineSignerOnlyAmino` → `getOfflineSignerAuto` so V3 proto SignDocs sign natively (Ledger via BitGet still falls back to amino).
  - WalletConnect EVM: fix latent bugs flagged by the V3 audit — add Aurora and Berachain to the EVM `getToolbox` switch, register `XLAYER_MAINNET_ID` so XLayer's namespace negotiation works.

### Patch Changes

- [#11](https://github.com/swapkit/wallets/pull/11) [`67d6989`](https://github.com/swapkit/wallets/commit/67d698968b20e68b92537b56d04a415ad516b84a) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/contracts@4.1.3,@swapkit/core@4.4.11,@swapkit/helpers@4.12.9,@swapkit/tokens@4.2.5,@swapkit/toolboxes@4.14.4,@swapkit/types@0.7.3,@swapkit/utxo-signer@2.1.1

- [#18](https://github.com/swapkit/wallets/pull/18) [`b4b4666`](https://github.com/swapkit/wallets/commit/b4b4666fccee2861aa733cf589a9a50aaf4ed981) Thanks [@towanTG](https://github.com/towanTG)! - Defer EVM network switch from wallet connect to method call time. On connect we now just read the wallet's currently selected address and wire the toolbox; `prepareNetworkSwitch` handles the chain switch lazily when a transaction method is invoked. Stops the "add chain" prompt storm users saw on first connect.

  Affected: evm-extensions (Metamask / Brave / Coinbase / EIP-6963), bitget, ctrl, okx, onekey, trustwallet, vultisig, phantom, talisman, keepkey-bex, passkeys.

- Updated dependencies [[`f7f0f94`](https://github.com/swapkit/wallets/commit/f7f0f94596d77727a0b5eeff4f70264177aba1ee), [`67d6989`](https://github.com/swapkit/wallets/commit/67d698968b20e68b92537b56d04a415ad516b84a), [`9dd5073`](https://github.com/swapkit/wallets/commit/9dd50734580ba787f335c925032dad82293523a7), [`b4b4666`](https://github.com/swapkit/wallets/commit/b4b4666fccee2861aa733cf589a9a50aaf4ed981), [`5202c86`](https://github.com/swapkit/wallets/commit/5202c86388c8b371b48e09c12aa7e5b2419d8ce6), [`5a5a117`](https://github.com/swapkit/wallets/commit/5a5a11738b1c8a2fd08fc571cc2156947ee05bd0)]:
  - @swapkit/wallet-extensions@4.5.0
  - @swapkit/wallet-hardware@4.7.0

## 4.6.4

### Patch Changes

- [`13bf898`](https://github.com/swapkit/wallets/commit/13bf898e4899ddb707faf711f8b8f355daa4635c) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Pin @swapkit/\* core dependency versions via root `overrides` to prevent transitive version drift, and bump to latest: @swapkit/core@4.4.10, @swapkit/helpers@4.12.8, @swapkit/plugins@4.6.24, @swapkit/server@4.2.35, @swapkit/toolboxes@4.14.3, @swapkit/wallet-core@4.1.28, @swapkit/wallet-keystore@4.3.16

- Updated dependencies [[`13bf898`](https://github.com/swapkit/wallets/commit/13bf898e4899ddb707faf711f8b8f355daa4635c)]:
  - @swapkit/wallet-extensions@4.4.3
  - @swapkit/wallet-hardware@4.6.3

## 4.6.3

### Patch Changes

- [#3](https://github.com/swapkit/wallets/pull/3) [`b4cdf9f`](https://github.com/swapkit/wallets/commit/b4cdf9f103ed527b970f0217f0da74433afb99bf) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.9,@swapkit/helpers@4.12.7,@swapkit/plugins@4.6.23,@swapkit/server@4.2.34,@swapkit/toolboxes@4.14.2,@swapkit/wallet-core@4.1.27,@swapkit/wallet-keystore@4.3.15

- Updated dependencies [[`b4cdf9f`](https://github.com/swapkit/wallets/commit/b4cdf9f103ed527b970f0217f0da74433afb99bf)]:
  - @swapkit/wallet-extensions@4.4.2
  - @swapkit/wallet-hardware@4.6.2

## 4.6.2

### Patch Changes

- [`b7087d7`](https://github.com/swapkit/wallets/commit/b7087d79f8c105a163825c21a512d33cfe9049ab) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Update core dependencies from SDK release

- Updated dependencies [[`b7087d7`](https://github.com/swapkit/wallets/commit/b7087d79f8c105a163825c21a512d33cfe9049ab)]:
  - @swapkit/wallet-extensions@4.4.1
  - @swapkit/wallet-hardware@4.6.1

## 4.6.0

### Minor Changes

- Migrate all dependencies from @swapkit-dev to @swapkit org; inline wallet-core and wallet-keystore packages

### Patch Changes

- Updated dependencies []:
  - @swapkit/wallet-extensions@4.4.0
  - @swapkit/wallet-hardware@4.6.0

## 4.5.15

### Patch Changes

- Updated dependencies [[`686341c`](https://github.com/swapkit/sdk/commit/686341cc66cc09b6389d19f57787203c72566ff8)]:
  - @swapkit-dev/toolboxes@4.11.2
  - @swapkit-dev/helpers@4.11.0
  - @swapkit-dev/wallet-extensions@4.3.6
  - @swapkit-dev/wallet-hardware@4.5.6
  - @swapkit-dev/wallet-keystore@4.3.6

## 4.5.14

### Patch Changes

- Updated dependencies [[`f661bbe`](https://github.com/swapkit/sdk/commit/f661bbe11f4b4562ecebbfd1f6a024f5ecbb35ad)]:
  - @swapkit-dev/toolboxes@4.11.1
  - @swapkit-dev/helpers@4.11.0
  - @swapkit-dev/wallet-extensions@4.3.5
  - @swapkit-dev/wallet-hardware@4.5.5
  - @swapkit-dev/wallet-keystore@4.3.5

## 4.5.13

### Patch Changes

- [#139](https://github.com/swapkit/sdk/pull/139) [`de2ae45`](https://github.com/swapkit/sdk/commit/de2ae45af86d78a25c4a3132e6f452362370a910) Thanks [@towanTG](https://github.com/towanTG)! - Add TON support for Trust Wallet: create dedicated trustwallet connector handling both EVM and TON chains, update widget chain config

- Updated dependencies [[`de2ae45`](https://github.com/swapkit/sdk/commit/de2ae45af86d78a25c4a3132e6f452362370a910), [`9804504`](https://github.com/swapkit/sdk/commit/9804504d0500d2a30dcc2677dba084a8a77cbcc7), [`997361a`](https://github.com/swapkit/sdk/commit/997361a6dabb079731268785c76d92e8e022b2be), [`9804504`](https://github.com/swapkit/sdk/commit/9804504d0500d2a30dcc2677dba084a8a77cbcc7), [`9804504`](https://github.com/swapkit/sdk/commit/9804504d0500d2a30dcc2677dba084a8a77cbcc7)]:
  - @swapkit-dev/wallet-extensions@4.3.4
  - @swapkit-dev/toolboxes@4.11.0
  - @swapkit-dev/helpers@4.11.0
  - @swapkit-dev/wallet-keystore@4.3.4
  - @swapkit-dev/wallet-hardware@4.5.4
  - @swapkit-dev/wallet-core@4.1.19

## 4.5.12

### Patch Changes

- Updated dependencies [[`c2de41f`](https://github.com/swapkit/sdk/commit/c2de41f9773f0814a11d3ec0d191598b253d67da)]:
  - @swapkit-dev/toolboxes@4.10.3
  - @swapkit-dev/helpers@4.10.7
  - @swapkit-dev/wallet-extensions@4.3.3
  - @swapkit-dev/wallet-hardware@4.5.3
  - @swapkit-dev/wallet-keystore@4.3.3
  - @swapkit-dev/wallet-core@4.1.18

## 4.5.11

### Patch Changes

- Updated dependencies [[`80dd152`](https://github.com/swapkit/sdk/commit/80dd1525a812573e6bb4d2218ea3a7b3e5e9eef6)]:
  - @swapkit-dev/wallet-hardware@4.5.2
  - @swapkit-dev/helpers@4.10.6
  - @swapkit-dev/toolboxes@4.10.2
  - @swapkit-dev/wallet-core@4.1.17
  - @swapkit-dev/wallet-extensions@4.3.2
  - @swapkit-dev/wallet-keystore@4.3.2

## 4.5.10

### Patch Changes

- Updated dependencies [[`6346a4a`](https://github.com/swapkit/sdk/commit/6346a4a3c5cdde95f282b841d80d79c8eece47a8)]:
  - @swapkit-dev/helpers@4.10.5
  - @swapkit-dev/toolboxes@4.10.1
  - @swapkit-dev/wallet-core@4.1.16
  - @swapkit-dev/wallet-extensions@4.3.1
  - @swapkit-dev/wallet-hardware@4.5.1
  - @swapkit-dev/wallet-keystore@4.3.1

## 4.5.9

### Patch Changes

- [#120](https://github.com/swapkit/sdk/pull/120) [`0fd10ee`](https://github.com/swapkit/sdk/commit/0fd10eedd1c39324d4559c3e44f94ab1d55e644a) Thanks [@towanTG](https://github.com/towanTG)! - feat(utxo): replace bitcoinjs-lib with scure-btc-signer for all UTXO chains

  Introduces @swapkit-dev/utxo-signer as a standalone signing package built on @noble/hashes and @scure/btc-signer. Refactors UTXO toolbox with HD wallet derivation, RBF (replace-by-fee) support, Zcash PCZT transaction builder, improved fee estimation, and batch UTXO fetching for Dogecoin. Hardware wallets (Ledger, Trezor, KeepKey) and keystore wallet updated to use the new signer.

- Updated dependencies [[`0fd10ee`](https://github.com/swapkit/sdk/commit/0fd10eedd1c39324d4559c3e44f94ab1d55e644a)]:
  - @swapkit-dev/utxo-signer@2.1.0
  - @swapkit-dev/toolboxes@4.10.0
  - @swapkit-dev/helpers@4.10.4
  - @swapkit-dev/wallet-hardware@4.5.0
  - @swapkit-dev/wallet-keystore@4.3.0
  - @swapkit-dev/wallet-extensions@4.3.0
  - @swapkit-dev/wallet-core@4.1.15

## 4.5.8

### Patch Changes

- Updated dependencies [[`365fd35`](https://github.com/swapkit/sdk/commit/365fd35f35e9ad171509ead07c234244187e0a1c)]:
  - @swapkit-dev/toolboxes@4.9.7
  - @swapkit-dev/helpers@4.10.3
  - @swapkit-dev/wallet-extensions@4.2.18
  - @swapkit-dev/wallet-hardware@4.4.19
  - @swapkit-dev/wallet-keystore@4.2.18

## 4.5.7

### Patch Changes

- Updated dependencies [[`861ab82`](https://github.com/swapkit/sdk/commit/861ab8293b8ec9ab486ff3a9fec09dbaa89d3bae)]:
  - @swapkit-dev/wallet-hardware@4.4.18

## 4.5.6

### Patch Changes

- Updated dependencies [[`cb3f8b4`](https://github.com/swapkit/sdk/commit/cb3f8b426eda4e65513b0d1fbfc263dff961a30d)]:
  - @swapkit-dev/helpers@4.10.3
  - @swapkit-dev/toolboxes@4.9.6
  - @swapkit-dev/wallet-core@4.1.14
  - @swapkit-dev/wallet-extensions@4.2.17
  - @swapkit-dev/wallet-hardware@4.4.17
  - @swapkit-dev/wallet-keystore@4.2.17

## 4.5.5

### Patch Changes

- Updated dependencies [[`36f0c95`](https://github.com/swapkit/sdk/commit/36f0c9535bec4d608a853d5a00f178b4f4cc09f4), [`3fbec61`](https://github.com/swapkit/sdk/commit/3fbec61cf9b4a5a6b8604c6c3b94d15a3e9de0d7)]:
  - @swapkit-dev/wallet-hardware@4.4.16
  - @swapkit-dev/toolboxes@4.9.5
  - @swapkit-dev/helpers@4.10.2
  - @swapkit-dev/wallet-extensions@4.2.16
  - @swapkit-dev/wallet-keystore@4.2.16
  - @swapkit-dev/wallet-core@4.1.13

## 4.5.4

### Patch Changes

- Updated dependencies [[`d49a4f2`](https://github.com/swapkit/sdk/commit/d49a4f21cd8929212161321f3ed9956dceb8d7c1)]:
  - @swapkit-dev/helpers@4.10.1
  - @swapkit-dev/toolboxes@4.9.4
  - @swapkit-dev/wallet-core@4.1.12
  - @swapkit-dev/wallet-extensions@4.2.15
  - @swapkit-dev/wallet-hardware@4.4.15
  - @swapkit-dev/wallet-keystore@4.2.15

## 4.5.3

### Patch Changes

- Updated dependencies [[`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`2a3f741`](https://github.com/swapkit/sdk/commit/2a3f74120c83724dc61360ac3bcae848683218c1), [`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`39e2cff`](https://github.com/swapkit/sdk/commit/39e2cff71fd205e4840545b1f3e394ec6933b33e), [`4c85d18`](https://github.com/swapkit/sdk/commit/4c85d1813a55cc3d205f647788ed56ace6372ebd), [`f041b69`](https://github.com/swapkit/sdk/commit/f041b69431a9c891780c931e591b8691a2a85daa)]:
  - @swapkit-dev/helpers@4.10.0
  - @swapkit-dev/toolboxes@4.9.3
  - @swapkit-dev/wallet-hardware@4.4.14
  - @swapkit-dev/wallet-extensions@4.2.14
  - @swapkit-dev/wallet-core@4.1.11
  - @swapkit-dev/wallet-keystore@4.2.14

## 4.5.2

### Patch Changes

- Updated dependencies [[`61296c8`](https://github.com/swapkit/sdk/commit/61296c81f33981c96bfba590c98298ee5629a06f)]:
  - @swapkit-dev/helpers@4.9.5
  - @swapkit-dev/toolboxes@4.9.2
  - @swapkit-dev/wallet-core@4.1.10
  - @swapkit-dev/wallet-extensions@4.2.13
  - @swapkit-dev/wallet-hardware@4.4.13
  - @swapkit-dev/wallet-keystore@4.2.13

## 4.5.1

### Patch Changes

- Updated dependencies [[`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`bdd6a23`](https://github.com/swapkit/sdk/commit/bdd6a237c41cb6a14465b04c9acbc3fbe2899be4)]:
  - @swapkit-dev/helpers@4.9.4
  - @swapkit-dev/toolboxes@4.9.1
  - @swapkit-dev/wallet-core@4.1.9
  - @swapkit-dev/wallet-extensions@4.2.12
  - @swapkit-dev/wallet-hardware@4.4.12
  - @swapkit-dev/wallet-keystore@4.2.12

## 4.5.0

### Minor Changes

- [#54](https://github.com/swapkit/sdk/pull/54) [`123f2d6`](https://github.com/swapkit/sdk/commit/123f2d6454e8023d28d0d878f95c876ca5738d10) Thanks [@ice-chillios](https://github.com/ice-chillios)! - feat(ripple): add XRPL token support with trust line management

  - Add token transfer support for XRPL issued currencies
  - Add trust line management: `getTrustLines`, `hasTrustLine`, `setTrustLine`, `setTrustLineAndBroadcast`
  - Add currency encoding utilities for hex/ASCII XRPL currency codes
  - Add known tokens list with verified issuers (USDC, RLUSD, Bitstamp, GateHub, Sologenic)
  - Add Xaman wallet support for token transfers and trust line operations
  - Add new Ripple-specific error codes
  - Mark Ripple as case-sensitive chain for asset identifiers

### Patch Changes

- Updated dependencies [[`8e2587a`](https://github.com/swapkit/sdk/commit/8e2587a0bfcd41a1023fadb821903a4961d0aeef), [`1640cd7`](https://github.com/swapkit/sdk/commit/1640cd7ba5ff3397d278ce6a08f84ee98cfd356f), [`123f2d6`](https://github.com/swapkit/sdk/commit/123f2d6454e8023d28d0d878f95c876ca5738d10)]:
  - @swapkit-dev/toolboxes@4.9.0
  - @swapkit-dev/helpers@4.9.3
  - @swapkit-dev/wallet-extensions@4.2.11
  - @swapkit-dev/wallet-hardware@4.4.11
  - @swapkit-dev/wallet-keystore@4.2.11
  - @swapkit-dev/wallet-core@4.1.8

## 4.4.10

### Patch Changes

- Updated dependencies [[`4d1ea1d`](https://github.com/swapkit/sdk/commit/4d1ea1da6528da59861d5e1f7de51cad41a1f0cc)]:
  - @swapkit-dev/wallet-extensions@4.2.10
  - @swapkit-dev/wallet-hardware@4.4.10
  - @swapkit-dev/helpers@4.9.2
  - @swapkit-dev/toolboxes@4.8.1
  - @swapkit-dev/wallet-core@4.1.7
  - @swapkit-dev/wallet-keystore@4.2.10

## 4.4.9

### Patch Changes

- Updated dependencies [[`8d9fd7d`](https://github.com/swapkit/sdk/commit/8d9fd7d56dbfe57638204060d029680452e08c39)]:
  - @swapkit-dev/toolboxes@4.8.0
  - @swapkit-dev/helpers@4.9.1
  - @swapkit-dev/wallet-extensions@4.2.9
  - @swapkit-dev/wallet-hardware@4.4.9
  - @swapkit-dev/wallet-keystore@4.2.9
  - @swapkit-dev/wallet-core@4.1.6

## 4.4.8

### Patch Changes

- Updated dependencies [[`08d41d2`](https://github.com/swapkit/sdk/commit/08d41d2476c56a6f81f5ea83902e6c497278c995)]:
  - @swapkit-dev/helpers@4.9.0
  - @swapkit-dev/toolboxes@4.7.0
  - @swapkit-dev/wallet-core@4.1.5
  - @swapkit-dev/wallet-extensions@4.2.8
  - @swapkit-dev/wallet-hardware@4.4.8
  - @swapkit-dev/wallet-keystore@4.2.8

## 4.4.7

### Patch Changes

- Updated dependencies [[`e8b5bd5`](https://github.com/swapkit/sdk/commit/e8b5bd5e2cb9709265a488b2a0201077342c89b4)]:
  - @swapkit-dev/toolboxes@4.6.7
  - @swapkit-dev/helpers@4.8.4
  - @swapkit-dev/wallet-extensions@4.2.7
  - @swapkit-dev/wallet-hardware@4.4.7
  - @swapkit-dev/wallet-keystore@4.2.7

## 4.4.6

### Patch Changes

- Updated dependencies [[`f220ae3`](https://github.com/swapkit/sdk/commit/f220ae38a32408093cebddc10b68a40bd088a64e)]:
  - @swapkit-dev/toolboxes@4.6.6
  - @swapkit-dev/helpers@4.8.4
  - @swapkit-dev/wallet-extensions@4.2.6
  - @swapkit-dev/wallet-hardware@4.4.6
  - @swapkit-dev/wallet-keystore@4.2.6

## 4.4.5

### Patch Changes

- Updated dependencies [[`71d84ca`](https://github.com/swapkit/sdk/commit/71d84ca4c243cbce6617cfdea7ea2f0feb696fd7)]:
  - @swapkit-dev/toolboxes@4.6.5
  - @swapkit-dev/helpers@4.8.4
  - @swapkit-dev/wallet-extensions@4.2.5
  - @swapkit-dev/wallet-hardware@4.4.5
  - @swapkit-dev/wallet-keystore@4.2.5

## 4.4.4

### Patch Changes

- Updated dependencies [[`c11cd18`](https://github.com/swapkit/sdk/commit/c11cd18052ca4e2f8c8fe0d678378e8d880073cd), [`fd43ab5`](https://github.com/swapkit/sdk/commit/fd43ab57e16d4ebac6960afc507678d427edf278), [`5d34cc2`](https://github.com/swapkit/sdk/commit/5d34cc2feb111517058a355d5215c66658469df6)]:
  - @swapkit-dev/helpers@4.8.4
  - @swapkit-dev/toolboxes@4.6.4
  - @swapkit-dev/wallet-core@4.1.4
  - @swapkit-dev/wallet-extensions@4.2.4
  - @swapkit-dev/wallet-hardware@4.4.4
  - @swapkit-dev/wallet-keystore@4.2.4

## 4.4.3

### Patch Changes

- Updated dependencies [[`34c9a02`](https://github.com/swapkit/sdk/commit/34c9a024716424e6b1ad0afe1d13097aca8aaca3), [`c79c65a`](https://github.com/swapkit/sdk/commit/c79c65ab5aabde6219e017501e7b1e3238ea316c), [`63c9069`](https://github.com/swapkit/sdk/commit/63c9069c76004e08beb42d289ed6d046c79e4e7f)]:
  - @swapkit-dev/toolboxes@4.6.3
  - @swapkit-dev/helpers@4.8.3
  - @swapkit-dev/wallet-extensions@4.2.3
  - @swapkit-dev/wallet-hardware@4.4.3
  - @swapkit-dev/wallet-keystore@4.2.3
  - @swapkit-dev/wallet-core@4.1.3

## 4.4.2

### Patch Changes

- Updated dependencies [[`38b55e7`](https://github.com/swapkit/sdk/commit/38b55e7e1455149f932a575cac4837d2b0a144db)]:
  - @swapkit-dev/toolboxes@4.6.2
  - @swapkit-dev/helpers@4.8.2
  - @swapkit-dev/wallet-extensions@4.2.2
  - @swapkit-dev/wallet-hardware@4.4.2
  - @swapkit-dev/wallet-keystore@4.2.2
  - @swapkit-dev/wallet-core@4.1.2

## 4.4.1

### Patch Changes

- [`50c49f8`](https://github.com/swapkit/sdk/commit/50c49f88c22c149fede95b109bab1b3ea0b300c4) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Bump

- Updated dependencies [[`49f58fb`](https://github.com/swapkit/sdk/commit/49f58fb78fd08c82bccae0d49d6f9eb9e9e04b2a), [`50c49f8`](https://github.com/swapkit/sdk/commit/50c49f88c22c149fede95b109bab1b3ea0b300c4)]:
  - @swapkit-dev/toolboxes@4.6.1
  - @swapkit-dev/helpers@4.8.1
  - @swapkit-dev/wallet-core@4.1.1
  - @swapkit-dev/wallet-extensions@4.2.1
  - @swapkit-dev/wallet-hardware@4.4.1
  - @swapkit-dev/wallet-keystore@4.2.1

## 4.4.0

### Minor Changes

- [`a4402e9`](https://github.com/swapkit/sdk/commit/a4402e91de5d634da24aa0c752f5e473132a4c71) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Removes async toolboxes and adapts code for it

- [#19](https://github.com/swapkit/sdk/pull/19) [`941d648`](https://github.com/swapkit/sdk/commit/941d648516ce8aca2c5e21827a27f75b34163cee) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add sync resolving for toolboxes and server sync methods

### Patch Changes

- Updated dependencies [[`a4402e9`](https://github.com/swapkit/sdk/commit/a4402e91de5d634da24aa0c752f5e473132a4c71), [`941d648`](https://github.com/swapkit/sdk/commit/941d648516ce8aca2c5e21827a27f75b34163cee)]:
  - @swapkit-dev/helpers@4.8.0
  - @swapkit-dev/toolboxes@4.6.0
  - @swapkit-dev/wallet-core@4.1.0
  - @swapkit-dev/wallet-extensions@4.2.0
  - @swapkit-dev/wallet-hardware@4.4.0
  - @swapkit-dev/wallet-keystore@4.2.0

## 4.3.15

### Patch Changes

- [#24](https://github.com/swapkit/sdk/pull/24) [`81936df`](https://github.com/swapkit/sdk/commit/81936df75586c2686ffd4b7b228f47b7461fa8d9) Thanks [@towanTG](https://github.com/towanTG)! - Validates Tron address before fetching balance

- Updated dependencies [[`148cd88`](https://github.com/swapkit/sdk/commit/148cd88c64ad573514454334e392bd7c65bb62e2), [`81936df`](https://github.com/swapkit/sdk/commit/81936df75586c2686ffd4b7b228f47b7461fa8d9)]:
  - @swapkit-dev/toolboxes@4.5.3
  - @swapkit-dev/wallet-core@4.0.57
  - @swapkit-dev/wallet-extensions@4.1.15
  - @swapkit-dev/wallet-hardware@4.3.3
  - @swapkit-dev/wallet-keystore@4.1.14

## 4.3.14

### Patch Changes

- [`799ccc8`](https://github.com/swapkit/sdk/commit/799ccc82896823a3233a48f97745b979622d5076) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Manual update to fix release

- Updated dependencies [[`799ccc8`](https://github.com/swapkit/sdk/commit/799ccc82896823a3233a48f97745b979622d5076)]:
  - @swapkit-dev/helpers@4.7.2
  - @swapkit-dev/toolboxes@4.5.2
  - @swapkit-dev/wallet-core@4.0.56
  - @swapkit-dev/wallet-extensions@4.1.14
  - @swapkit-dev/wallet-hardware@4.3.2
  - @swapkit-dev/wallet-keystore@4.1.13

## 4.3.13

### Patch Changes

- [`4d60682`](https://github.com/swapkit/sdk/commit/4d606827eda5a8e1842cad9bcf1c88ff0d6f5517) Thanks [@towanTG](https://github.com/towanTG)! - Releases latest changes from public repo - enables monad for some wallets, fixes sui tokens tx building and fixes vultisig

- Updated dependencies [[`2b554fa`](https://github.com/swapkit/sdk/commit/2b554fa2c8c2b7cf5e9c4b8c2b7570393889c443), [`4d60682`](https://github.com/swapkit/sdk/commit/4d606827eda5a8e1842cad9bcf1c88ff0d6f5517), [`2b554fa`](https://github.com/swapkit/sdk/commit/2b554fa2c8c2b7cf5e9c4b8c2b7570393889c443), [`f6d9e39`](https://github.com/swapkit/sdk/commit/f6d9e390a3dc47d777c934d891626c2e8e97e45b)]:
  - @swapkit-dev/wallet-extensions@4.1.13
  - @swapkit-dev/helpers@4.6.0
  - @swapkit-dev/toolboxes@4.5.0
  - @swapkit-dev/wallet-core@4.0.55
  - @swapkit-dev/wallet-hardware@4.3.1
  - @swapkit-dev/wallet-keystore@4.1.12
