# @swapkit-dev/wallet-hardware

## 7.1.1

### Patch Changes

- [#346](https://github.com/swapkit/wallets/pull/346) [`748cb8e`](https://github.com/swapkit/wallets/commit/748cb8e6a68ece6c6736f0a0ee960c73156147fb) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Messages signed with Trezor on Ethereum and other EVM chains now start with `0x`, like those of other wallets, so tools that check signatures accept them.

## 7.1.0

### Minor Changes

- [#265](https://github.com/swapkit/wallets/pull/265) [`3978812`](https://github.com/swapkit/wallets/commit/39788128238e9b13806a6e92263c05db2491048e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor runs on Trezor Connect 10. Approvals, PIN and passphrase now happen in Trezor Suite (desktop when it is running, Suite Web otherwise) instead of the old Connect popup. The `coreMode` setting accepts `auto`, `suite-desktop` or `suite-web`, and Suite's permission prompt shows an `appIcon`, which defaults to the SwapKit emblem. The `popup`, `connectSrc`, `lazyLoad`, `transports`, `transportReconnect`, `pendingTransportEvent` and `interactionTimeout` settings are no longer used.

### Patch Changes

- [#317](https://github.com/swapkit/wallets/pull/317) [`4304535`](https://github.com/swapkit/wallets/commit/4304535bf271cb8dfbc82bf62b7ce861dcfd781b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor no longer offers Dash. Trezor Connect 10 removed the coin, so connecting it failed with "Coin not found".

## 7.0.2

### Patch Changes

- [#294](https://github.com/swapkit/wallets/pull/294) [`5f52380`](https://github.com/swapkit/wallets/commit/5f523804b6ae80d8d625657e782af94c0e90f63c) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#582](https://github.com/swapkit/sdk/pull/582) Trezor integrations can set an app name and icon (via @swapkit/helpers@6.10.0)
  - [#583](https://github.com/swapkit/sdk/pull/583) [Bot] Update Token List (via @swapkit/helpers@6.10.0)
  - [#584](https://github.com/swapkit/sdk/pull/584) Accept the new post-quantum Zcash addresses (via @swapkit/toolboxes@7.1.0)
  - [#585](https://github.com/swapkit/sdk/pull/585) Keep Zcash transfers working after the NU8 network upgrade (via @swapkit/toolboxes@7.1.0)

- [#282](https://github.com/swapkit/wallets/pull/282) [`8bd0948`](https://github.com/swapkit/wallets/commit/8bd094835b9209fb28473c49c61780c99e856194) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger Zcash signing accepts transactions built for the NU8 network upgrade.

## 7.0.1

### Patch Changes

- [#271](https://github.com/swapkit/wallets/pull/271) [`c8f0938`](https://github.com/swapkit/wallets/commit/c8f0938eb80599568c2d8ab4cd32cba3d8e98b2e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Cosmos and Cardano libraries now match the versions `@swapkit/toolboxes` 7 expects: `cosmjs-types` 0.11.0, `@stricahq/typhonjs` 3.1.0 and `@cosmjs/*` 0.39. Installing these packages next to the SwapKit SDK no longer pulls in a second copy of those libraries or of the SDK itself.

## 7.0.0

### Major Changes

- [#238](https://github.com/swapkit/wallets/pull/238) [`b513d40`](https://github.com/swapkit/wallets/commit/b513d408121085705c0d078433953b7b6c2611ad) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **NEAR wallets now come from the `near-api-js` 7 toolbox of `@swapkit/toolboxes` 7.** The NEAR wallets these packages connect (Wallet Selector, WalletConnect and the keystore in `@swapkit/wallets`, Ledger in `@swapkit/wallet-hardware`, OneKey in `@swapkit/wallet-extensions`) take and return `near-api-js` 7 transactions, signed transactions and public keys instead of `@near-js/*` 2.x ones. `@swapkit/sdk` bundles these wallets and moves to `@swapkit/core` 6, `@swapkit/plugins` 6, `@swapkit/server` 7 and `@swapkit/wallet-keystore` 7. The `@swapkit/toolboxes` 7 and `@swapkit/plugins` 6 release notes list the NEAR toolbox changes.

  To upgrade:

  - Upgrade the SwapKit SDK packages (`@swapkit/core`, `@swapkit/plugins`, `@swapkit/toolboxes` and the rest) together with these packages, so every NEAR wallet comes from the same toolbox.
  - Uninstall `@near-js/accounts`, `@near-js/crypto` and `@near-js/transactions` if you installed them for SwapKit. To use NEAR, install `near-api-js` 7.5.3, the version `@swapkit/toolboxes` 7.0.0 pins. It is now an optional peer dependency (`^7.5.3`) of `@swapkit/wallets`, `@swapkit/wallet-hardware` and `@swapkit/wallet-extensions`, so these packages accept the `near-api-js` 7.x that a later `@swapkit/toolboxes` pins without a release of their own; `@swapkit/sdk` declares no peer of its own and reaches it through `@swapkit/wallets`. `near-api-js` 7.5.3 declares `engines: { node: ">=22.22.2", pnpm: ">=10.4.1" }`. None of these packages declares an `engines` field, so projects that do not install `near-api-js` are not held to that minimum.

  Wallet Selector 10 still signs `@near-js` 2.x transactions, so `@swapkit/wallets` keeps `@near-js/transactions` and `@near-js/crypto` 2.x and hands each transaction to the selected wallet as the same borsh bytes, rebuilt as 2.x classes. A transaction that the 2.x encoding cannot carry unchanged, such as one with a gas key action, is rejected with `wallet_near_method_not_supported` before the wallet sees it.

  `@swapkit/wallet-hardware` moves `@ledgerhq/hw-app-near` to 6.38, which builds on `near-api-js` 7. Installing the Ledger wallet no longer pulls in `near-api-js` 3 and the `@near-js` 1.x packages.

### Minor Changes

- [#252](https://github.com/swapkit/wallets/pull/252) [`4f773a3`](https://github.com/swapkit/wallets/commit/4f773a3854b6fa16e2a71bac3e3df1110ca85362) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger signs messages on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash, Dash and Tron, so NEAR limit orders placed from a Ledger can be cancelled. The wallet now exposes `signMessage` and declares the `message` signing capability on those chains: BIP-137 (base64) on the Bitcoin family and TIP-191 (`0x` hex, as TronWeb `signMessageV2`) on Tron. Every signature is checked against the connected address before it is returned (`wallet_ledger_invalid_signature`). On the Bitcoin family only legacy and native SegWit addresses declare the capability; a Taproot or nested SegWit account has no `signMessage`, since the Ledger apps cannot sign BIP-322. The devices show a hash of the message rather than its text (the Bitcoin app shows the text when it is short enough), and the Tron app must have "Blind signing" enabled in its settings: when it is off, signing fails with `wallet_ledger_signing_error` and a message that says so. The clients' `signMessage` asks for the `sign-personal-message` interaction through `onDeviceActionState`.

- [#259](https://github.com/swapkit/wallets/pull/259) [`a0a6f80`](https://github.com/swapkit/wallets/commit/a0a6f802ac96c5a5cafadc23586c26eb4b12b5f7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor signs messages on Bitcoin, Litecoin, Dogecoin, Bitcoin Cash and Dash, so NEAR limit orders placed from a Trezor can be cancelled. The wallet now exposes `signMessage` (BIP-137, base64) and declares the `message` signing capability on those chains. Only legacy and native SegWit accounts get it; Taproot and nested SegWit accounts have no `signMessage`. The signature is checked against the connected address before it is returned (`toolbox_utxo_message_signing_failed`). Tron and Solana are not covered: Trezor Connect has no Tron message signing, and its Solana message signing signs a different envelope than the raw text.

### Patch Changes

- [#238](https://github.com/swapkit/wallets/pull/238) [`b513d40`](https://github.com/swapkit/wallets/commit/b513d408121085705c0d078433953b7b6c2611ad) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Update SwapKit SDK dependencies:

  - [#533](https://github.com/swapkit/sdk/pull/533) Move the NEAR toolbox and plugin from the deprecated @near-js/\* packages to near-api-js 7
  - [#505](https://github.com/swapkit/sdk/pull/505) Add an Esplora UTXO data provider (via @swapkit/toolboxes@7.0.0)
  - [#579](https://github.com/swapkit/sdk/pull/579) Show an error instead of an empty wallet when Blockchair fails (via @swapkit/toolboxes@7.0.0)
  - [#575](https://github.com/swapkit/sdk/pull/575) Let a keystore use a named NEAR account such as alice.near (via @swapkit/toolboxes@7.0.0)
  - [#576](https://github.com/swapkit/sdk/pull/576) Let Pearl swaps work without setting up your own Pearl node access (via @swapkit/toolboxes@7.0.0)
  - [#573](https://github.com/swapkit/sdk/pull/573) Let Zcash sends work with QuickNode's Blockbook (via @swapkit/toolboxes@7.0.0)
  - [#578](https://github.com/swapkit/sdk/pull/578) Fix CI: Fix the error shown when a named NEAR account doesn't exist (via @swapkit/toolboxes@7.0.0)
  - [#580](https://github.com/swapkit/sdk/pull/580) Fix token approval from a swap route on EVM chains (via @swapkit/toolboxes@7.0.0)
  - [#577](https://github.com/swapkit/sdk/pull/577) [Bot] Update Token List (via @swapkit/toolboxes@7.0.0)
  - [#532](https://github.com/swapkit/sdk/pull/532) Register .near names from any NEAR wallet and confirm the account was created
  - [#551](https://github.com/swapkit/sdk/pull/551) Sign NEAR limit order cancels with the connected wallet
  - [#550](https://github.com/swapkit/sdk/pull/550) Taproot message signing and verification
  - [#538](https://github.com/swapkit/sdk/pull/538) Swap quotes can ask for an exact output amount (via @swapkit/helpers@6.8.0)
  - [#549](https://github.com/swapkit/sdk/pull/549) Add message signing and verification for Bitcoin-family chains, Tron, Solana and EVM (via @swapkit/helpers@6.8.0)
  - [#552](https://github.com/swapkit/sdk/pull/552) Read Tron balances from the configured node so funded wallets stop showing as empty (via @swapkit/helpers@6.8.0)
  - [#555](https://github.com/swapkit/sdk/pull/555) Fix Aptos token balances and reject incomplete addresses (via @swapkit/helpers@6.8.0)
  - [#545](https://github.com/swapkit/sdk/pull/545) Stop Stellar token sends to accounts that cannot receive the token (via @swapkit/helpers@6.8.0)
  - [#547](https://github.com/swapkit/sdk/pull/547) SwapKitApi.getGasRate returns the gas rates instead of always failing (via @swapkit/helpers@6.8.0)
  - [#556](https://github.com/swapkit/sdk/pull/556) Large Solana transfers sign the exact amount, and oversized UTXO amounts are refused instead of rounded (via @swapkit/helpers@6.8.0)
  - [#543](https://github.com/swapkit/sdk/pull/543) Reject Bitcoin-style sends that are too small before asking the user to sign (via @swapkit/helpers@6.8.0)
  - …and 6 more dependency changes

## 6.3.3

### Patch Changes

- [#204](https://github.com/swapkit/wallets/pull/204) [`16a2136`](https://github.com/swapkit/wallets/commit/16a2136bd417a634442920941b038cb97923a5e1) Thanks [@ice-chillios](https://github.com/ice-chillios)! - KeepKey Cosmos (ATOM) transfers now pay the toolbox fee for the chosen fee option (Fast when none is given), or the given `feeRate`, instead of a fixed 500 uatom that the Cosmos Hub rejects as below its minimum gas price of 0.005 uatom. Connecting a KeepKey also no longer writes into the SDK's shared default Cosmos fee, which lowered the fee of every other Cosmos wallet in the app on SDK releases with a higher default.

- [#253](https://github.com/swapkit/wallets/pull/253) [`7395dff`](https://github.com/swapkit/wallets/commit/7395dff6cdac88b0796894cd2c9756f51a9b9c29) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:

  - [#551](https://github.com/swapkit/sdk/pull/551) Sign NEAR limit order cancels with the connected wallet
  - [#542](https://github.com/swapkit/sdk/pull/542) Let Solana sends choose a faster fee level based on current network demand
  - [#553](https://github.com/swapkit/sdk/pull/553) Include activation costs when estimating transfer fees to new addresses
  - [#549](https://github.com/swapkit/sdk/pull/549) Add message signing and verification for Bitcoin-family chains, Tron, Solana and EVM
  - [#538](https://github.com/swapkit/sdk/pull/538) Swap quotes can ask for an exact output amount (via @swapkit/helpers@6.8.0)
  - [#550](https://github.com/swapkit/sdk/pull/550) Taproot message signing and verification (via @swapkit/helpers@6.8.0)
  - [#552](https://github.com/swapkit/sdk/pull/552) Read Tron balances from the configured node so funded wallets stop showing as empty (via @swapkit/helpers@6.8.0)
  - [#555](https://github.com/swapkit/sdk/pull/555) Fix Aptos token balances and reject incomplete addresses (via @swapkit/helpers@6.8.0)
  - [#532](https://github.com/swapkit/sdk/pull/532) Register .near names from any NEAR wallet and confirm the account was created (via @swapkit/helpers@6.8.0)
  - [#545](https://github.com/swapkit/sdk/pull/545) Stop Stellar token sends to accounts that cannot receive the token (via @swapkit/helpers@6.8.0)
  - [#547](https://github.com/swapkit/sdk/pull/547) SwapKitApi.getGasRate returns the gas rates instead of always failing (via @swapkit/helpers@6.8.0)
  - [#556](https://github.com/swapkit/sdk/pull/556) Large Solana transfers sign the exact amount, and oversized UTXO amounts are refused instead of rounded (via @swapkit/helpers@6.8.0)
  - [#543](https://github.com/swapkit/sdk/pull/543) Reject Bitcoin-style sends that are too small before asking the user to sign (via @swapkit/helpers@6.8.0)
  - [#548](https://github.com/swapkit/sdk/pull/548) [Bot] Update Token List (via @swapkit/helpers@6.8.0)
  - …and 4 more dependency changes
  - [#541](https://github.com/swapkit/sdk/pull/541) Let apps check a Stellar memo before sending
  - [#540](https://github.com/swapkit/sdk/pull/540) Let apps check an XRP destination tag before sending
  - [#537](https://github.com/swapkit/sdk/pull/537) Zcash can read its chain data from a Blockbook provider such as QuickNode
  - [#536](https://github.com/swapkit/sdk/pull/536) Zcash transfers no longer make one extra request per unspent output

## 6.3.2

### Patch Changes

- [#237](https://github.com/swapkit/wallets/pull/237) [`7c3a437`](https://github.com/swapkit/wallets/commit/7c3a4379fa5face6487f9b40fdb22303218bf715) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - KeepKey XRP sends now carry the destination tag passed to `transfer`. Before, the tag was dropped and every payment went out with tag 0, so a deposit to an exchange was not credited.

- [#234](https://github.com/swapkit/wallets/pull/234) [`0be5037`](https://github.com/swapkit/wallets/commit/0be5037635a7b22b654ecd042c8b93b78e065ad1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:

  - [#528](https://github.com/swapkit/sdk/pull/528) [`13922bb`](https://github.com/swapkit/sdk/commit/13922bbaa479aa89ae8c484cc50bb720eb6d7014) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - XRP transfers now accept an optional `destinationTag` (`transfer` on the Ripple toolbox and `SwapKit().transfer`), which exchanges need to credit a deposit; a tag that is not an integer from 0 to 4294967295, or that conflicts with the tag in an X-address recipient, is rejected with the new `toolbox_ripple_invalid_destination_tag` error. Memos and transfers without a tag are unchanged.
  - [#529](https://github.com/swapkit/sdk/pull/529) [`6043b59`](https://github.com/swapkit/sdk/commit/6043b59f8090fe1484704c3682e8cb3080675d68) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Stellar `transfer` and `createTransaction` accept an optional `memoType` (`"text"`, `"id"`, `"hash"` or `"return"`), so a deposit to an exchange that expects an id memo can now be sent with `memoType: "id"` and the id as a decimal string. Without `memoType` the memo is still sent as text and transactions are unchanged.
  - [#509](https://github.com/swapkit/sdk/pull/509) [`8345e3d`](https://github.com/swapkit/sdk/commit/8345e3d8dc127d39a7379eb0840789f40cf72222) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `estimateTransactionFee` on EVM chains waits for the built transfer or approval before it estimates the fee. Before, it spread the unresolved promise and estimated an empty transaction. With the OP-stack L1 fee in the toolbox estimate, that empty transaction would throw `toolbox_evm_invalid_transaction` on Optimism, Base and Unichain, because the L1 fee quote needs a `to` address. The estimate now prices the real transaction, so it fails when the node cannot simulate it: with `toolbox_evm_insufficient_balance` when the balance does not cover the transfer, and with `toolbox_evm_error_estimating_gas_limit` otherwise, for example a reverting token transfer.
  - [#527](https://github.com/swapkit/sdk/pull/527) [`92f538b`](https://github.com/swapkit/sdk/commit/92f538b53d4dbffb74a96a957b4fca9668a17346) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - `estimateTransactionFee` now returns the real network fee for transfers on Solana, Near, Starknet and Aleo instead of zero, using each chain's own estimator for the connected wallet. An estimation failure on these chains now throws, as it already does on EVM and UTXO chains.
  - [#521](https://github.com/swapkit/sdk/pull/521) The Cardano toolbox reads its Blockfrost endpoint from `rpcUrls[Chain.Cardano]` and its key from the new `apiKeys.blockfrost` setting, sent as the `project_id` header. (via @swapkit/toolboxes@6.8.0)
  - [#509](https://github.com/swapkit/sdk/pull/509) `estimateTransactionFee` on EVM chains bills an EIP-1559 fee as `maxFeePerGas * gasLimit` instead of adding the priority tip a second time, adds the OP-stack L1 data and operator fee on Optimism,… (via @swapkit/toolboxes@6.8.0)
  - [#517](https://github.com/swapkit/sdk/pull/517) Add Pearl (`Chain.Pearl`, PRL) as a Taproot-only UTXO chain: BIP86 addresses at `m/86'/808276'/0'/0/0`, sending to Taproot (`prl1p…`) addresses (pay-to-merkle-root `prl1z…` addresses are not… (via @swapkit/toolboxes@6.8.0)
  - [#524](https://github.com/swapkit/sdk/pull/524) Solana `createTransaction`, `transfer` and `estimateTransactionFee` accept optional `computeUnitLimit` and `computeUnitPrice` (micro-lamports per compute unit), which prepend the matching compute… (via @swapkit/toolboxes@6.8.0)
  - [#500](https://github.com/swapkit/sdk/pull/500) Let integrators plug in their own UTXO data provider per chain with `SKConfig.set({ utxoDataProviders: { [chain]: provider } })`, implementing `UtxoDataProvider`; chains without one keep reading… (via @swapkit/toolboxes@6.8.0)
  - [#423](https://github.com/swapkit/sdk/pull/423) UTXO script-type mistakes fail with SwapKit errors instead of `TypeError`s, `@swapkit/toolboxes/utxo` exports `getSupportedScriptTypes`, `isScriptTypeSupported` and `assertScriptTypeSupported`, and… (via @swapkit/toolboxes@6.8.0)
  - [#506](https://github.com/swapkit/sdk/pull/506) The Bitcoin Cash toolbox signs through the shared UTXO toolbox instead of its own copy of the signer, so a toolbox built from a phrase computes its seed once and is built in about 7 ms instead of 14… (via @swapkit/toolboxes@6.8.0)
  - [#522](https://github.com/swapkit/sdk/pull/522) Bitcoin transactions built by the UTXO toolbox no longer pay at least 5 sat/vB. (via @swapkit/toolboxes@6.8.0)
  - [#531](https://github.com/swapkit/sdk/pull/531) Gnosis transactions priced by the toolbox can be signed again. (via @swapkit/toolboxes@6.8.0)
  - …and 8 more dependency changes
  - [#432](https://github.com/swapkit/sdk/pull/432) [`204ab48`](https://github.com/swapkit/sdk/commit/204ab48b732dcd36c3b824fd883dcee3088b3185) Thanks [@GiMa-SwapKit](https://github.com/GiMa-SwapKit)! - Add Quantus (`Chain.Quantus`, `QTC`) mainnet support, with its toolbox exported from `@swapkit/toolboxes/substrate`, keystore wallet support, server toolbox dispatch and address validation, explorer links and fee estimation in `SwapKit()`.
  - [#469](https://github.com/swapkit/sdk/pull/469) [`352a71a`](https://github.com/swapkit/sdk/commit/352a71aa7505b5038b63e0e3a2ff114a833ffbd7) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `getWalletWithBalance`, and `getBalance` with `refresh`, now load THORChain, Maya, Cosmos (GAIA), Tron, XRP, Cardano and Sui balances from the SwapKit API in a single attempt and fall back to the wallet's own balance read when the request fails or does not answer within 5 seconds, a custom `SKConfig` `getBalance` endpoint included; the toolboxes for these chains still read balances from the chain.
  - [#496](https://github.com/swapkit/sdk/pull/496) [`d352de7`](https://github.com/swapkit/sdk/commit/d352de78a86f8dd27d02fa72f369b08b5e514e9a) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `estimateTransactionFee` passes its `feeOptionKey` to the Cosmos Hub, Kujira and Noble estimate, so it returns the fee of that option instead of the Fast fee.
  - [#498](https://github.com/swapkit/sdk/pull/498) [`6e8191e`](https://github.com/swapkit/sdk/commit/6e8191ec3c723c4b44aa7947429dfc1d0eb5ed17) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Failed requests are retried only when retrying can help. Network errors, SDK timeouts before a response arrives and 500, 502, 503 and 504 are still retried with backoff, and 408 and network errors from node-fetch 2 or a fetch from another realm are now retried too. 501 and 505-599 (including Cloudflare's 520-524) are no longer retried and fail at once, and so does a 429 without a readable `Retry-After` from the SwapKit API (the configured `envs.apiUrl` or `envs.devApiUrl`, or the `localMode` URLs while local mode is on); a 429 like that from any other host, such as Blockchair, Midgard or THORNode, is still retried with backoff. A 429 or 503 with a `Retry-After` of whole seconds or an IMF-fixdate HTTP date (other values are ignored) waits that long on any host, never less than the usual backoff, and fails at once when the wait is longer than `retry.maxDelay`; browsers can read `Retry-After` only when the server lists it in `Access-Control-Expose-Headers`. When a Blockchair 429 fails at once this way, `getUtxoApi(chain).getUtxos` returns a shorter or empty list or entries with an empty `txHex`, and its `getBalance` and `getAddressData` report a balance of 0, without an error, as running out of retries already did. A request whose `onSuccess` throws a `TypeError` is no longer sent again. A 2xx whose body times out or is cut off now rejects with the error that interrupted the body instead of resolving to `{}`, and is not sent again; an empty or non-JSON 2xx body still resolves to `{}`. Aborting the caller's `abortController` or `signal` (which used to be ignored) ends the request at once without a retry, and the SDK timeout no longer aborts the caller's `abortController`. (via @swapkit/helpers@6.6.0)
  - [#510](https://github.com/swapkit/sdk/pull/510) [`c11a1be`](https://github.com/swapkit/sdk/commit/c11a1be049a4df57d6a38977b557dab06fed60b9) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Configure MegaETH mainnet: official RPC plus a dRPC fallback (the chain shipped with an empty `rpcUrls`, so wallets and toolboxes skipped it), a working explorer URL, and a 1 s block time. (via @swapkit/helpers@6.6.0)
  - [#493](https://github.com/swapkit/sdk/pull/493) [`06e1ccd`](https://github.com/swapkit/sdk/commit/06e1ccd4698bfaa44ae0810ec7c35e77bb128423) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.6.0)
  - …and 69 more dependency changes

## 6.3.1

### Patch Changes

- [#231](https://github.com/swapkit/wallets/pull/231) [`a76b6a6`](https://github.com/swapkit/wallets/commit/a76b6a60bc4dc936711098ce80760804686a0264) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - KeepKey on Cosmos and XRP, and OKX Wallet on Cosmos, now reject a transfer of a token they cannot send instead of sending the chain's native coin in its place. The error is thrown before the device or the wallet is asked to sign.

- [#222](https://github.com/swapkit/wallets/pull/222) [`2b5bd20`](https://github.com/swapkit/wallets/commit/2b5bd207fd816a18e9fab13d0b899f58ce4a1d53) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#487](https://github.com/swapkit/sdk/pull/487) [`4c192c9`](https://github.com/swapkit/sdk/commit/4c192c939cb142989c13048f31fe681a15312020) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Zcash transactions now pay the ZIP-317 conventional fee instead of a per-byte rate. Coin selection, fee estimation and sweeps price inputs per logical action, so UTXOs worth more than their marginal cost are no longer dropped as uneconomical and payable wallets are no longer rejected. The marginal fee switches from 5,000 to 1,000 zats at mainnet height 3,590,000 (ZIP 2009). `accumulative` takes an optional `marginalFee` for Zcash and `calculateZcashFee` is exported so the API can share the same fee. `feeRate` and `FeeOption` have no effect on Zcash because ZIP-317 has no fee market; the conventional fee for the expected mining height is always paid. Other UTXO chains are unchanged. (via @swapkit/toolboxes@6.6.1)
  - [#484](https://github.com/swapkit/sdk/pull/484) [`c03235b`](https://github.com/swapkit/sdk/commit/c03235b7a06fc3c71c67c0407a2c8c5159b4cb17) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/toolboxes@6.6.1)

## 6.3.0

### Minor Changes

- [#215](https://github.com/swapkit/wallets/pull/215) [`5904076`](https://github.com/swapkit/wallets/commit/5904076f28afd4866331fd735f3b0d7f6dd2adaf) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger keeps signing Zcash through the NU7 network upgrade (mainnet block 3,543,405, around 5 November 2026). The Ledger Zcash signer kit moves to 0.9.0, the first release whose mainnet table carries the NU7 consensus branch id `0x77190ad9`, and the client now maps a transaction built under NU7 to that activation height. Each previous transaction is framed with the same height, so a v4 input is hashed under the branch the transaction is signed for rather than the kit's default. Before NU7 nothing changes: transactions built under Ironwood still sign under Ironwood. The device must run the Zcash app release that accepts the NU7 branch id, installed from Ledger Live. The Device Management Kit moves to 1.11.0, with the Ethereum signer kit and context module on the matching releases, and `@swapkit/utxo-signer` to 3.2.0 across the wallet packages.

- [#182](https://github.com/swapkit/wallets/pull/182) [`190babc`](https://github.com/swapkit/wallets/commit/190babc006c9ff5cc54fc71e3098f1556e7ab2ed) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add HyperCore (Hyperliquid) support to the Trezor wallet for USDC transfers and swaps.

### Patch Changes

- [#208](https://github.com/swapkit/wallets/pull/208) [`6e087ca`](https://github.com/swapkit/wallets/commit/6e087ca27f3890c5ea627481b9a2d3cffff14234) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Sign Zcash sends and swaps on Ledger again. The connector told the device that change returns to the account's receive address, and the Zcash app only accepts a change path on the internal chain (`…/1/x`), so every transaction was refused with status `6986` before the review screen. Change on a receive address is now left for the device to show as a regular output, which you approve along with the payment.

- [#215](https://github.com/swapkit/wallets/pull/215) [`5904076`](https://github.com/swapkit/wallets/commit/5904076f28afd4866331fd735f3b0d7f6dd2adaf) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:

  - [#465](https://github.com/swapkit/sdk/pull/465) [`d03591d`](https://github.com/swapkit/sdk/commit/d03591dd257fb2735d1ce1eb72540e11082a084e) Thanks [@towanTG](https://github.com/towanTG)! - Zcash transactions keep working through the NU7 network upgrade (mainnet block 3,543,405, around 5 November 2026), which rejects version 4 transactions. From the activation block on, the Zcash toolbox builds version 5 transactions with the NU7 consensus branch id `0x77190ad9`; before it, nothing changes. If the block height can't be fetched, building a Zcash transaction now fails with `toolbox_utxo_api_error` instead of guessing the format, because a guess on the wrong side of an upgrade produces a transaction the network rejects. `@swapkit/utxo-signer` can now build, sign, parse and compute the txid of transparent version 5 transactions, including version 5 PSBTs and PCZTs, and exports `getZcashTransactionFormat` and `ZCASH_NU7_ACTIVATION_HEIGHT`. Parsing a raw Zcash transaction now keeps input txids in the right byte order, so re-serializing it no longer changes them.
  - [#485](https://github.com/swapkit/sdk/pull/485) [`c380f81`](https://github.com/swapkit/sdk/commit/c380f812ad4e844a5a0782e020699b6d9ff5a10a) Thanks [@0xepicode](https://github.com/0xepicode)! - The UTXO toolbox's Blockchair host is now configurable via `SKConfig.set({ blockchairApiUrl })`. When set, every Blockchair read and broadcast routes through that host (the `/{chain-slug}` path is still appended), letting a consumer proxy the calls and keep the API key server-side instead of shipping it to the browser. Unset, it defaults to `https://api.blockchair.com` as before. (via @swapkit/helpers@6.4.2)
  - [#472](https://github.com/swapkit/sdk/pull/472) [`f960277`](https://github.com/swapkit/sdk/commit/f960277adc6f9f20807f732858324eef971cb397) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Solana token transfers now use the token program that owns the mint. Before, every transfer was built for the original SPL Token program, so transfers of Token-2022 tokens such as PYUSD failed with "incorrect program id". A mint that does not exist, or that neither program owns, now throws `toolbox_solana_unsupported_token_program` from `createTransaction`, `transfer` and `estimateTransactionFee`. `getBalanceFromRPC` also lists Token-2022 balances, and `checkPayerBalance` sizes a new Token-2022 token account like the payer's own. (via @swapkit/helpers@6.4.2)
  - [#466](https://github.com/swapkit/sdk/pull/466) [`2957c2f`](https://github.com/swapkit/sdk/commit/2957c2fe6605b10b08e280acc0aefd43fb095d64) Thanks [@ice-chillios](https://github.com/ice-chillios)! - THORChain and Maya tokens whose denom contains more than one "/", such as staked RUJI (`x/staking-x/ruji`), now keep their full name. Their balances show under the right asset, and sending or depositing them uses the full denom instead of a cut-off one that the chain rejects. THORChain and Maya asset identifiers with an empty part, such as `THOR.ETH//ETH`, are now rejected with `helpers_invalid_asset_identifier` instead of being cut short. (via @swapkit/helpers@6.4.2)
  - [#484](https://github.com/swapkit/sdk/pull/484) [`c03235b`](https://github.com/swapkit/sdk/commit/c03235b7a06fc3c71c67c0407a2c8c5159b4cb17) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.4.2)
  - [#481](https://github.com/swapkit/sdk/pull/481) [`b09262a`](https://github.com/swapkit/sdk/commit/b09262a0113cbd09f3c2b08711008dfbd55a0e76) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Zcash transfers to ZIP-320 TEX addresses (`tex1…`), the format THORChain publishes its ZEC vault in, are now built instead of being rejected as invalid. TEX addresses are reported as their own `tex` address type, THORChain and Maya swaps accept them as the ZEC destination, and `toTransparentZcashAddress` converts one to the `t1` address it pays on chain. (via @swapkit/toolboxes@6.6.0)
  - [#477](https://github.com/swapkit/sdk/pull/477) [`efc495d`](https://github.com/swapkit/sdk/commit/efc495df7dfb7851876e5d8ca7567ce64070b494) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Selling from HyperCore now works through NEAR Intents as well as Flashnet, and each swap sends the funds to the account that provider credits. (via @swapkit/toolboxes@6.6.0)
  - [#483](https://github.com/swapkit/sdk/pull/483) [`b717e30`](https://github.com/swapkit/sdk/commit/b717e309061c894fb7b6b9d27acffa1e58399efa) Thanks [@0xepicode](https://github.com/0xepicode)! - Transparent Zcash swaps now broadcast the extracted network transaction instead of the PCZT envelope. The toolbox signer discriminated the transaction it received with `instanceof ZcashPSBT` / `instanceof PCZT`, but the swap plugin builds that transaction through a dynamic import of `@swapkit/utxo-signer`, which a bundler can resolve to a different module instance than the toolbox's static import. The `instanceof` check then missed, the signer fell through to its generic branch, and the still-wrapped PSBT was broadcast as its PCZT envelope — which the network rejects. The signer now discriminates by shape — a PCZT and a ZcashPSBT both expose `extract`, a raw transaction does not — which is independent of class identity. (via @swapkit/toolboxes@6.6.0)
  - [#479](https://github.com/swapkit/sdk/pull/479) [`d3e65c6`](https://github.com/swapkit/sdk/commit/d3e65c6ee0d79cf6d515fa87c668749232a4cb01) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The limit order parameter types used by the SwapKit plugin are now exported, so projects that re-export the plugins can build their type declarations again. (via @swapkit/plugins@5.2.1)
  - [#478](https://github.com/swapkit/sdk/pull/478) [`0ea5efb`](https://github.com/swapkit/sdk/commit/0ea5efbcd24d3771b169e893d583760c64838f6b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Tron toolbox now reports `toolbox_tron_insufficient_balance` instead of `toolbox_tron_transaction_creation_failed` when the node rejects a TRX or TRC-20 transfer because the wallet cannot cover it, including the extra fee for sending to an account that is not activated yet. The node's reason is kept in the error info, and `transfer` no longer wraps this error in `toolbox_tron_token_transfer_failed`. (via @swapkit/plugins@5.2.1)
  - [#460](https://github.com/swapkit/sdk/pull/460) [`9190931`](https://github.com/swapkit/sdk/commit/9190931bb2c1f911543a22cb8ccc91e3913cfe6c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add limit orders. A `SwapKit` instance with the `swapkit` plugin exposes `swapKit.limitOrder`: `tokens`, `quote`, `build`, `sign`, `submit`, `execute`, `list`, `get`, `allowedProviders` and `canSign`, plus `cancel.build`, `cancel.sign`, `cancel.submit` and `cancel.execute`. `execute({ build })` signs a built order with the connected wallet and submits it in one step; `cancel.execute(orderId)` does the same for a cancellation.
  - [#467](https://github.com/swapkit/sdk/pull/467) [`6ddbd12`](https://github.com/swapkit/sdk/commit/6ddbd12b87af88d304aa575518970214ca4516e9) Thanks [@ice-chillios](https://github.com/ice-chillios)! - `getTokenAddress` and `getChecksumAddressFromAsset` now use `isGasAsset`, so `MONAD.MON`, `XLAYER.OKB` and `GNO.xDAI` resolve to the native asset address instead of returning `null` or throwing. Identifiers that repeat the chain name on a chain whose gas asset has another ticker, such as `ARB.ARB` or `BSC.BSC`, no longer resolve to the native asset address. `ContractAddress[Chain.Optimism]` is now the zero address, like every EVM chain except Polygon, so `OP.ETH` resolves to the zero address instead of the OP token contract (`0x4200000000000000000000000000000000000042`). `OP.OP` without an address still resolves to the OP token contract. The Botanix toolbox now targets the Botanix network instead of Sonic. (via @swapkit/helpers@6.4.0)
  - [#474](https://github.com/swapkit/sdk/pull/474) [`f107064`](https://github.com/swapkit/sdk/commit/f10706478e42440912a009b011b92b4e345104f8) Thanks [@ice-chillios](https://github.com/ice-chillios)! - The TON toolbox spaces out and retries its requests to the public Toncenter endpoint, which allows about one request per second without an API key, so TON jetton sales such as TON.USDT are much less likely to fail there. Requests to the chain's default endpoints start at least 1.1 seconds apart, through a queue shared by every toolbox in the process. Waits therefore grow with concurrent TON activity; for servers and other high-volume use, configure a custom TON RPC or a Toncenter API key, which is not spaced out. The endpoint health check is not queued. A request rejected with 429 or a gateway error (502 and above) is sent again after 1, 2 and 4 seconds. A node's 500 answer, such as a rejected message, a timeout and a network failure fail at once. A jetton lookup that the RPC does not answer is reported as `helpers_chain_rpc_connection_failed` instead of `core_swap_contract_not_found`. A toolbox looks up each jetton wallet address only once per jetton and owner. (via @swapkit/helpers@6.4.0)
  - [#464](https://github.com/swapkit/sdk/pull/464) [`c20cc10`](https://github.com/swapkit/sdk/commit/c20cc10b4534c7948dfe4b57f29e07f1b183f1ca) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.4.0)
  - [#468](https://github.com/swapkit/sdk/pull/468) [`8062907`](https://github.com/swapkit/sdk/commit/8062907e7f2dd5a7c12f436b9ee3a2b5fad66e15) Thanks [@ice-chillios](https://github.com/ice-chillios)! - The TON toolbox no longer falls back to Orbs TON Access when every configured TON RPC fails. That service no longer returns any nodes, so the fallback itself failed with an unclear error. Now the toolbox throws `helpers_chain_rpc_connection_failed`, and jetton transfers and sweeps report that error instead of `core_swap_contract_not_found`. Set a working endpoint with `SKConfig.setRpcUrl(Chain.Ton, [...])` or pass `provider` to the toolbox. The `@orbs-network/ton-access` dependency is removed. (via @swapkit/toolboxes@6.5.0)

- [#216](https://github.com/swapkit/wallets/pull/216) [`894f4bd`](https://github.com/swapkit/wallets/commit/894f4bd0e6a42deed66e9400abd18fbf625ed574) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor signs transparent Zcash as version 5 transactions, carrying the branch id, expiry and lock time of the transaction it was handed instead of a fixed version 4 header. Signing as v4 made Trezor Connect fetch and parse every previous transaction, and it cannot read the v6 transactions in use since Ironwood, so spending ZEC received that way failed with "Transaction has unexpected data"; v5 commits to the input amounts directly and needs no previous transactions. It also keeps Trezor working through the NU7 network upgrade (mainnet block 3,543,405, around 5 November 2026), which rejects version 4 transactions: the SDK resolves the branch id and version from the block height, and the signer now passes them through. `signPCZT` returns a v5 PCZT carrying the header Trezor signed, so the transaction extracted from it matches the signatures. A transaction handed over as raw bytes carries no input amounts, so the signer now looks them up by outpoint before signing and refuses when one cannot be resolved, instead of asking the device to sign zero-value inputs.

## 6.2.0

### Minor Changes

- [#199](https://github.com/swapkit/wallets/pull/199) [`d8f31cf`](https://github.com/swapkit/wallets/commit/d8f31cf2b8e35d4d2960a77bba9f1d11ca7514f9) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Cardano support to the Ledger wallet for ADA transfers, including native tokens returned as change.

- [#197](https://github.com/swapkit/wallets/pull/197) [`9d12547`](https://github.com/swapkit/wallets/commit/9d1254709b882c4f8428e105056b6a607b5dcd19) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Robinhood Chain support to the Ledger wallet. Ledger has not published network metadata for Robinhood yet, so the device shows the transaction as a blind signature on an unknown network.

- [#198](https://github.com/swapkit/wallets/pull/198) [`d135c23`](https://github.com/swapkit/wallets/commit/d135c23031bd6abb74e3f7327e40bf237dc0f859) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Stellar support to the Ledger wallet for XLM and Stellar asset payments, trustlines and fee bump transactions. The device shows the transaction exactly as it will be submitted.

- [#200](https://github.com/swapkit/wallets/pull/200) [`905249f`](https://github.com/swapkit/wallets/commit/905249ff52bec255e3c49d3b837e72ac6dcb5e3c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add TON support to the Ledger wallet for TON and jetton transfers. The Ledger TON app signs one message per transaction, and payloads it cannot display need blind signing enabled on the device.

- [#206](https://github.com/swapkit/wallets/pull/206) [`8b72bc7`](https://github.com/swapkit/wallets/commit/8b72bc72c8a5eb45792ac6af0d05dbec6d554d2d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Wallet connectors now declare every signing capability they have in one `signingSupport` map on the wallet descriptor, per chain: `direct` (sign a transaction without broadcasting it), `typedData` (EIP-712 typed data) and `btcMessage` (Bitcoin message signing), e.g. `metamaskWallet.connectMetamask.signingSupport[Chain.Ethereum]` is `{ direct: true, typedData: true }`. Each connected chain wallet also carries its entry as `signing`. A capability that is not listed means the connector cannot do it on that chain.

  - Connectors no longer pass `directSigningSupport`; their `direct` values moved into `signingSupport` unchanged. `directSigningSupport` on the descriptor and `supportsDirectSigning` on a chain wallet are still derived from it, so existing readers keep working.
  - `typedData` is declared on the EVM chains each connector actually connects: MetaMask, EVM extensions (EIP-6963, Brave, Coinbase web), Ledger Wallet Provider, Ledger, Trezor, KeepKey, KeepKey extension, Phantom (Ethereum), OKX, Bitget, OneKey, Passkeys, Vultisig, Coinbase mobile, Talisman, Cosmostation, Trust Wallet and Keystore.
  - WalletConnect declares no typed data signing, since its EVM signer cannot sign typed data today. Its `direct` value still also depends on what the connected session allows.
  - Bitcoin message signing (`btcMessage`) is not declared by any wallet yet.

  This is a declaration only: no signing method is added, removed or changed on any wallet, and every value is the same as before. Requires the matching `@swapkit/wallet-core` and `@swapkit/helpers` release that adds `signingSupport`.

### Patch Changes

- [#206](https://github.com/swapkit/wallets/pull/206) [`8b72bc7`](https://github.com/swapkit/wallets/commit/8b72bc72c8a5eb45792ac6af0d05dbec6d554d2d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:

  - [#459](https://github.com/swapkit/sdk/pull/459) [`29bda2c`](https://github.com/swapkit/sdk/commit/29bda2c7a7f69112fc9403c042cb4aee7c2010a5) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Wallets now declare all their signing capabilities per chain in one `signingSupport` map on `createWallet`: `direct` (signs the transaction the API builds for a route), `typedData` (EIP-712) and `btcMessage` (BIP-137), with the names exported as `SigningCapability`. Undeclared capabilities count as unsupported, and each connected chain wallet carries its capabilities as `signing`. Use `walletSupportsDirectSigning(wallet)` to check for direct signing; it understands wallets from both old and new connectors.
  - [#462](https://github.com/swapkit/sdk/pull/462) [`adf132c`](https://github.com/swapkit/sdk/commit/adf132ce1b856153be10f132372cb4fd6cabe7d6) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - EVM wallets wrapped by `prepareNetworkSwitch` now switch to the chain's network before `signTypedData`, as they already do before sending a transaction. A refused or impossible switch fails with `helpers_failed_to_switch_network` before anything is signed. Message signing (`signMessage`) is unchanged. (via @swapkit/helpers@6.3.0)
  - [#457](https://github.com/swapkit/sdk/pull/457) [`59568bc`](https://github.com/swapkit/sdk/commit/59568bcafbe907e7efa3a6ee0eb55a8c2500bac4) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - EVM `signTypedData` now accepts standard EIP-712 payloads that include `EIP712Domain` in `types`, as wallets and backends produce them for `eth_signTypedData_v4`. Such payloads previously threw; callers no longer need to strip `EIP712Domain` before signing. If the declared `EIP712Domain` does not exactly match the fields of `domain` (names, types and canonical order), signing rejects with `toolbox_evm_typed_data_domain_mismatch` instead of signing a different domain. Payloads without it sign exactly as before. (via @swapkit/helpers@6.3.0)
  - [#453](https://github.com/swapkit/sdk/pull/453) [`e8988db`](https://github.com/swapkit/sdk/commit/e8988dbd06040f6b134163e7d9cba1910b9ee711) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.3.0)
  - [#373](https://github.com/swapkit/sdk/pull/373) [`218e46d`](https://github.com/swapkit/sdk/commit/218e46d12d423e0420143ec410f0a4c8d102ab8d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add the `toolbox_lightspark_*` block (91301 to 91313) to `SwapKitError.ErrorCode` for the new Lightning toolbox: `toolbox_lightspark_missing_credentials`, `toolbox_lightspark_invalid_invoice`, `toolbox_lightspark_invoice_amount_mismatch`, `toolbox_lightspark_invoice_destination_mismatch`, `toolbox_lightspark_invoice_expired`, `toolbox_lightspark_invoice_already_settled`, `toolbox_lightspark_fee_limit_exceeded`, `toolbox_lightspark_invalid_params`, `toolbox_lightspark_api_error`, `toolbox_lightspark_invalid_amount`, `toolbox_lightspark_invalid_destination`, `toolbox_lightspark_network_mismatch` and `toolbox_lightspark_signing_key_unavailable`. An unloadable node signing key is reported as `toolbox_lightspark_signing_key_unavailable`, distinct from `toolbox_lightspark_missing_credentials`, so an integrator branching on the code can tell an unloaded key from an absent credential. (via @swapkit/helpers@6.2.0)
  - [#447](https://github.com/swapkit/sdk/pull/447) [`b827853`](https://github.com/swapkit/sdk/commit/b827853cd1bfa68a9bd733843b3740f10ecab359) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.2.0)
  - [#445](https://github.com/swapkit/sdk/pull/445) [`0e9f9ee`](https://github.com/swapkit/sdk/commit/0e9f9ee3e9c6769ded65394d5aef2e3704c7e7a7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TON now uses Toncenter (`https://toncenter.com/api/v2/jsonRPC`) as its default RPC and goes through the same health-checked `rpcUrls` fallback as other chains. Orbs node discovery is only used when every configured TON RPC fails, so an Orbs outage no longer breaks TON addresses, fees or transfers. The TON RPC health check now calls `getMasterchainInfo`; the previous `getAddressInformation` call with an empty address was rejected by every node. (via @swapkit/helpers@6.1.2)
  - [#443](https://github.com/swapkit/sdk/pull/443) [`81b8303`](https://github.com/swapkit/sdk/commit/81b83032429f8e2bd496335d252563dd4a69a60f) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Solana's default derivation path is now `m/44'/501'/0'/0'` (four hardened levels) instead of a five-level BIP44 shape. Keystore and passkey already derived this path by trimming the default, so their addresses do not change. `getSolanaToolbox({ phrase })` without an explicit `derivationPath` now derives the same address as the keystore, Phantom and Trezor Suite, which moves the address for anyone relying on that fallback. Hardware wallets that read `NetworkDerivationPath[Chain.Solana]` now receive a path the device firmware accepts. (via @swapkit/helpers@6.1.2)
  - [#419](https://github.com/swapkit/sdk/pull/419) [`b1b908b`](https://github.com/swapkit/sdk/commit/b1b908b64f5078d7bead574c5ff45f9ce4995ee8) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Remove the CTRL (formerly XDEFI) and Leap wallet options, along with CTRL provider detection, its account-change listener and wallet-specific error codes. Update Cosmos signer documentation to refer to supported wallets. Integrations must remove CTRL and Leap from wallet configuration and use a supported wallet instead. (via @swapkit/helpers@6.1.1)
  - [#434](https://github.com/swapkit/sdk/pull/434) [`151c624`](https://github.com/swapkit/sdk/commit/151c6247a0c84e75d365853a48630d20d746477e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Support Zcash swaps through THORChain: only transparent addresses are accepted and the ZEC minimum amount matches the THORChain dust threshold. (via @swapkit/helpers@6.1.1)
  - [#435](https://github.com/swapkit/sdk/pull/435) [`94a2a79`](https://github.com/swapkit/sdk/commit/94a2a79867f89b5a12f34169a20e904469a010dc) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add `tonConnect` to the SKConfig integrations type so wallets can read the TON Connect manifest URL from `SKConfig.get("integrations").tonConnect?.manifestUrl`. (via @swapkit/helpers@6.1.1)
  - [#430](https://github.com/swapkit/sdk/pull/430) [`9d44f87`](https://github.com/swapkit/sdk/commit/9d44f87ec8cd6ebef168a8ea64ec492f25d3d305) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.1.1)
  - [#426](https://github.com/swapkit/sdk/pull/426) [`489fa6c`](https://github.com/swapkit/sdk/commit/489fa6c90f668c65b3b7ec2a7d355449f5312ce2) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Relay support: `ProviderName.RELAY` is now available, and Relay routes resolve to the generic `swapkit` plugin for any wallet (like Flashnet, Mayan and PactSwap), which signs the route's prebuilt EVM transaction. (via @swapkit/helpers@6.1.0)
  - [#427](https://github.com/swapkit/sdk/pull/427) [`607fac7`](https://github.com/swapkit/sdk/commit/607fac77adfa5fc2e3bd221c71a82b2a99337b56) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - `getTHORNameCost` and `getMAYANameCost` now match on-chain pricing: the 10 RUNE / 10 CACAO registration fee already includes the first year, and each extra year costs 1.0512 (20 tor or 2000 base units per block × 5,256,000 blocks). (via @swapkit/helpers@6.1.0)
  - [#415](https://github.com/swapkit/sdk/pull/415) [`3e3dca0`](https://github.com/swapkit/sdk/commit/3e3dca0aea7625917a797c1a8183c60a47ae5574) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.1.0)
  - [#452](https://github.com/swapkit/sdk/pull/452) [`8f3ecb0`](https://github.com/swapkit/sdk/commit/8f3ecb0522e2433f38012277446fd56ba1a223c5) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Sui toolbox now talks to Sui over gRPC instead of JSON-RPC, which Sui's public fullnodes stopped serving. Balances, transfers, sweeps, fee estimates and swaps from Sui work again with the default RPC. A custom Sui RPC set in `rpcUrls` must now serve gRPC. (via @swapkit/toolboxes@6.4.1)

- [#188](https://github.com/swapkit/wallets/pull/188) [`50b40ae`](https://github.com/swapkit/wallets/commit/50b40ae157d131afd79929725f343ea2a75b5326) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Sign Zcash transactions on Trezor. The connector asked Trezor Connect for the coin `zcash`, which Connect resolves by path when fetching an address but only by ticker when signing, so every Zcash send and swap failed with `Method_UnknownCoin` before reaching the device. It now passes `zec`.

  Signing failures also now say why. The error read the reason from `payload.error`, but Connect returns it as `message`, so every failure surfaced as a bare `{"chain":"ZEC"}`. It now carries the device's message and code, the derivation path, which signing path ran, and a summary of the request: version, branch id, input amounts, outputs by kind, and the implied fee.

## 6.1.1

### Patch Changes

- [#201](https://github.com/swapkit/wallets/pull/201) [`f0b1fac`](https://github.com/swapkit/wallets/commit/f0b1fac7c9e7bfd8b8d25853f9463d1515de813d) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Pin ethers to the same version `@swapkit/toolboxes` requires, so applications that install both no longer end up with two copies of ethers. Two copies made the SDK treat browser and hardware wallets as plain RPC providers and fail with a gas estimation error when the wallet was on a different network than the swap.

- [#203](https://github.com/swapkit/wallets/pull/203) [`f3d5e76`](https://github.com/swapkit/wallets/commit/f3d5e76875593767d4075fed5bfb7bd1cb8958a1) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#373](https://github.com/swapkit/sdk/pull/373) [`218e46d`](https://github.com/swapkit/sdk/commit/218e46d12d423e0420143ec410f0a4c8d102ab8d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add the `toolbox_lightspark_*` block (91301 to 91313) to `SwapKitError.ErrorCode` for the new Lightning toolbox: `toolbox_lightspark_missing_credentials`, `toolbox_lightspark_invalid_invoice`, `toolbox_lightspark_invoice_amount_mismatch`, `toolbox_lightspark_invoice_destination_mismatch`, `toolbox_lightspark_invoice_expired`, `toolbox_lightspark_invoice_already_settled`, `toolbox_lightspark_fee_limit_exceeded`, `toolbox_lightspark_invalid_params`, `toolbox_lightspark_api_error`, `toolbox_lightspark_invalid_amount`, `toolbox_lightspark_invalid_destination`, `toolbox_lightspark_network_mismatch` and `toolbox_lightspark_signing_key_unavailable`. An unloadable node signing key is reported as `toolbox_lightspark_signing_key_unavailable`, distinct from `toolbox_lightspark_missing_credentials`, so an integrator branching on the code can tell an unloaded key from an absent credential. (via @swapkit/helpers@6.2.0)
  - [#447](https://github.com/swapkit/sdk/pull/447) [`b827853`](https://github.com/swapkit/sdk/commit/b827853cd1bfa68a9bd733843b3740f10ecab359) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.2.0)
  - [#449](https://github.com/swapkit/sdk/pull/449) [`e105e04`](https://github.com/swapkit/sdk/commit/e105e0417e77c486406706ecf1c0ed12c77c4375) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - The Starknet toolbox uses a wallet-provided account only to sign and send. Network reads and fee estimates go through the configured Starknet RPC, so wallets that bundle an older starknet.js (such as OKX Wallet) no longer fail with `getClassHashAt` of undefined or an "Invalid block id" error. (via @swapkit/toolboxes@6.4.0)

## 6.1.0

### Minor Changes

- [#183](https://github.com/swapkit/wallets/pull/183) [`c70b145`](https://github.com/swapkit/wallets/commit/c70b145d0c22ba5c965f0c2edbb2f95aecfda688) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Cardano support to the Trezor wallet for ADA transfers, including native tokens returned as change.

- [#175](https://github.com/swapkit/wallets/pull/175) [`eda85f4`](https://github.com/swapkit/wallets/commit/eda85f47eb7ecdfc0c43dc0d3a8135c20e23ca22) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Solana support to the Trezor wallet.

- [#180](https://github.com/swapkit/wallets/pull/180) [`87401f9`](https://github.com/swapkit/wallets/commit/87401f9beecb7e45e4b808a216a67bcc4e57b9cd) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Stellar support to the Trezor wallet.

- [#173](https://github.com/swapkit/wallets/pull/173) [`93e7b81`](https://github.com/swapkit/wallets/commit/93e7b81fb8a364819c9e39653a086dc9abe321b1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Tron support to the Trezor wallet for TRX and TRC20 transfers.

- [#174](https://github.com/swapkit/wallets/pull/174) [`a2f67a1`](https://github.com/swapkit/wallets/commit/a2f67a180c7f04b83670130281d74db72a792e33) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add XRP support to the Trezor wallet for native XRP payments.

### Patch Changes

- [#186](https://github.com/swapkit/wallets/pull/186) [`12d7ef8`](https://github.com/swapkit/wallets/commit/12d7ef8fbae997d1bc7e54c80be949fc4a21df29) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#444](https://github.com/swapkit/sdk/pull/444) [`d9f486d`](https://github.com/swapkit/sdk/commit/d9f486d8197c13523934e6524bdcd9e3371fdebb) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Export Cardano transaction helpers from `@swapkit/toolboxes/cardano` so hardware and browser wallets can reuse them, and sign keystore transactions over the body exactly as received instead of a re-encoded copy. `decodeCardanoWitnessSet` turns the signatures a CIP-30 wallet returns into the list `addCardanoVkeyWitnesses` accepts. (via @swapkit/toolboxes@6.3.0)
  - [#439](https://github.com/swapkit/sdk/pull/439) [`92e68f2`](https://github.com/swapkit/sdk/commit/92e68f28a36915bf35fa3b9ddb4d249f035a522c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Allow the Stellar toolbox to use an external signer, so hardware wallets can sign Stellar transactions without exposing a seed phrase. (via @swapkit/toolboxes@6.3.0)
  - [#440](https://github.com/swapkit/sdk/pull/440) [`ab0cc3d`](https://github.com/swapkit/sdk/commit/ab0cc3d80439fd1541616bfc0cdf8e8798c06590) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Keep THORChain and Maya balances loading when the account holds a denom `AssetValue` cannot parse. Secured assets such as `btc-btc` threw inside `getBalance`, which rejected the whole call and left RUNE and every other balance of the chain empty. Those denoms are now skipped and the rest are returned. (via @swapkit/toolboxes@6.3.0)
  - [#445](https://github.com/swapkit/sdk/pull/445) [`0e9f9ee`](https://github.com/swapkit/sdk/commit/0e9f9ee3e9c6769ded65394d5aef2e3704c7e7a7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - TON now uses Toncenter (`https://toncenter.com/api/v2/jsonRPC`) as its default RPC and goes through the same health-checked `rpcUrls` fallback as other chains. Orbs node discovery is only used when every configured TON RPC fails, so an Orbs outage no longer breaks TON addresses, fees or transfers. The TON RPC health check now calls `getMasterchainInfo`; the previous `getAddressInformation` call with an empty address was rejected by every node. (via @swapkit/toolboxes@6.3.0)
  - [#447](https://github.com/swapkit/sdk/pull/447) [`b827853`](https://github.com/swapkit/sdk/commit/b827853cd1bfa68a9bd733843b3740f10ecab359) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/toolboxes@6.3.0)
  - [#443](https://github.com/swapkit/sdk/pull/443) [`81b8303`](https://github.com/swapkit/sdk/commit/81b83032429f8e2bd496335d252563dd4a69a60f) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Solana's default derivation path is now `m/44'/501'/0'/0'` (four hardened levels) instead of a five-level BIP44 shape. Keystore and passkey already derived this path by trimming the default, so their addresses do not change. `getSolanaToolbox({ phrase })` without an explicit `derivationPath` now derives the same address as the keystore, Phantom and Trezor Suite, which moves the address for anyone relying on that fallback. Hardware wallets that read `NetworkDerivationPath[Chain.Solana]` now receive a path the device firmware accepts. (via @swapkit/toolboxes@6.3.0)

## 6.0.1

### Patch Changes

- [#177](https://github.com/swapkit/wallets/pull/177) [`b1ade19`](https://github.com/swapkit/wallets/commit/b1ade19247a2e0661ad4b4f165d2880914c0a5c7) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Fix Trezor signing of UTXO memos longer than 75 bytes and stop Zcash transactions from dropping an unreadable memo

## 6.0.0

### Major Changes

- [#137](https://github.com/swapkit/wallets/pull/137) [`6f2d300`](https://github.com/swapkit/wallets/commit/6f2d300b8096b535d224b043a9b214a63852d069) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Migrate Ledger connections to the Device Management Kit by default. `@swapkit/wallets` and `@swapkit/sdk` re-export the Ledger wallet, so they carry these changes too.

  Browser connections now discover and reuse one WebHID DMK session. Consumers that manage the device lifecycle can pass a caller-owned `dmkSession`; `originToken` authenticates EVM Transaction Checks, and `onDeviceActionState` exposes device prompts to the UI. New exports: `getLedgerDMKSession`, `preloadLedgerDMK`, `disconnectLedgerDMKSession` and the `LedgerDMKSession`, `LedgerDeviceActionState` and `LedgerDeviceActionStateHandler` types.

  Breaking changes:

  - WebUSB is no longer used. The default connection requires WebHID, so browsers without it (Android Chrome) can no longer connect a Ledger: the connection fails with `wallet_ledger_webhid_not_supported`, and `wallet_ledger_webusb_not_supported` is no longer raised. A Ledger the user already granted to the site reconnects without the device picker; otherwise opening the picker needs a user gesture, so call `preloadLedgerDMK()` ahead of the click to keep the gesture window.
  - Device errors are now `SwapKitError`s: `wallet_connection_rejected_by_user`, `wallet_ledger_device_locked`, `wallet_ledger_app_not_open`, `wallet_ledger_connection_error` or `wallet_ledger_transport_error`, with the DMK tag, status word and innermost message in `info`. Code that matched hw-transport's `TransportStatusError` or `statusCode` must switch to `errorKey`. A rejection on the device maps to `wallet_connection_rejected_by_user` on every chain, including NEAR, Sui and Tron signing and the Cosmos and THORChain apps, which reject with 0x6986. Errors from an injected LedgerJS `transport` are mapped the same way, with the hw-transport error kept as the `cause`.
  - EVM chains require a DMK session; passing a LedgerJS `transport` for them throws `wallet_ledger_invalid_params`. The injected `transport` remains a temporary compatibility path for other chains, cannot be combined with `dmkSession`, and no longer signs Zcash (hw-app-btc picks a pre-Ironwood branch id). Bitcoin `signTransaction` over it returns the finalised transaction from the legacy app, like the other legacy UTXO chains.
  - EVM signing opens the Ethereum app for every EVM chain, so it must be installed; another Ethereum-compatible app open on the device is no longer used. On Stax and Flex the signer kit asks the user once, on the device, to opt in to Transaction Checks, whether or not an `originToken` is passed.
  - EVM transactions fall back to blind signing on every chain, not only on Arc: when the device rejects the clear-signing metadata, the signer kit signs again without it (after any device error other than the user's refusal), and metadata the Ledger services fail to return is skipped. An outage or a blocked Ledger domain can therefore turn a clear-signed ERC-20 approval into a blind signature on any chain; the device still requires blind signing to be enabled and the user to confirm. `onDeviceActionState` reports the `signer.eth.steps.blindSignTransactionFallback` and `signer.eth.steps.signTypedDataLegacy` steps so a UI can warn about it. EIP-712 signing already fell back to hash-only signing on every chain.
  - EVM `signMessage` signs a string as its UTF-8 bytes, as ethers signers do, and a `Uint8Array` as raw bytes. The LedgerJS client hex-decoded string messages, so callers that passed hex text must pass `getBytes(hex)` instead.
  - EVM `signTransaction` rejects a transaction whose `chainId` differs from the client's chain with `wallet_ledger_invalid_params` instead of signing it for that chain.
  - Legacy Zcash PCZT v4 signing is no longer a supported Ledger path.
  - UTXO `transfer` honours `feeOptionKey` and defaults to `FeeOption.Fast`, like the toolbox transfers and the other hardware wallets, instead of always paying the average rate. Swap memos are signed exactly as given: the Bitcoin Cash, Litecoin, Dogecoin, Dash and Zcash transfers no longer shorten them, which dropped the price limit, the affiliate fee or the destination.

  EVM, Bitcoin, Cosmos and transparent Zcash signing use the Ledger Device Signer Kits (the Zcash kit is still pre-1.0). THORChain uses its app-v2 protocol in one atomic DMK action, and chains without a signer kit run their existing Ledger app client through an operation-scoped DMK bridge. A default session that was lost (device unplugged, `disconnectLedgerDMKSession()`) is re-established on the next operation instead of failing until the wallet reconnects. The Ledger entry no longer loads any Ledger library eagerly, so `@swapkit/wallet-hardware/ledger`, and through it `@swapkit/wallets/ledger` and `@swapkit/sdk`, can be imported under Node ESM.

  EVM message, transaction and full EIP-712 signing use the current signer APIs, sending only the types the primary type references, and an untyped gasPrice-only transaction is signed as legacy, as before. Arc keeps Ledger support: the Ethereum signer kit loads the network certificate and Ledger-signed network descriptor itself, replacing the `PROVIDE_NETWORK_INFORMATION` APDUs added in 4.11.0. The signer kit's blind-signing telemetry, which reports the chain, target address and device model to Ledger on every signature, is disabled, as is its second sign reporter.

  Bitcoin requests PSBT signatures from the signer kit and finalises the transaction locally, keeping the transaction version the toolbox built. Inputs carry the full previous transaction, checked against the input txid and fetched when missing, so the device can verify input amounts. Each input must spend the script its derivation path derives and a `witnessUtxo` it carries must match the previous output, or signing fails with `wallet_ledger_invalid_params` before the device is asked. Zcash transfer signing produces the transparent v5 transaction required by the current Zcash app and accepts v4, v5 and v6 previous transactions, each bound to its planned input; `signAndBroadcastTransaction` also finds the previous transactions of a raw route transaction decoded with `ZcashTransaction.fromBytes`, whose txids are in wire order.

  Ledger Cosmos (ATOM) transfers use the toolbox's own transfer: they pay the toolbox fee for the chosen fee option (Fast by default) instead of a static fee below the Cosmos Hub's minimum gas price, honour `sweep`, and throw when the node rejects the transaction instead of returning its hash.

  Cosmos and THORChain signatures are normalised to low-S, THORChain rejects hardened change or address-index path segments instead of silently clearing them, and memo (OP_RETURN) outputs no longer break legacy UTXO signing. The Bitcoin Cash, Litecoin, Dogecoin and Dash apps now sign THORChain swap memos of up to 88 bytes, which used to fail on the device with 0x6a80 from 56 bytes; a longer memo is refused with `wallet_ledger_invalid_params` before the device is asked. The Bitcoin Cash app now shows the outputs as CashAddr, as the dApp does, and no longer warns about unverified inputs, because signing passes `cashaddr` and trusted inputs as Ledger Live does. THORChain Amino signing keeps a compatibility normaliser for object-shaped deposit assets while signing the canonical string form expected on-chain.

  The DMK, its WebHID transport, the context module and the signer kits are bundled into the package, and their licences ship in `dist/THIRD_PARTY_LICENSES.md`.

### Minor Changes

- [#172](https://github.com/swapkit/wallets/pull/172) [`2e6cc48`](https://github.com/swapkit/wallets/commit/2e6cc48d67302ec77da01eb01ef8fd2ce01eb3d4) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Hyperevm and Robinhood support to the Trezor wallet.

### Patch Changes

- [#137](https://github.com/swapkit/wallets/pull/137) [`6f2d300`](https://github.com/swapkit/wallets/commit/6f2d300b8096b535d224b043a9b214a63852d069) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Ledger Bitcoin wallets take their script type from the account path (BIP44 legacy, BIP49 nested SegWit, BIP84 native SegWit, BIP86 taproot) and fall back to the address form only for a custom purpose, so `scriptType` and `getAddressFromKeys` report the account's real type. The other Ledger UTXO chains keep taking it from the address the device returns, which is the form their app signs for.

  A Bitcoin BIP86 path now connects as a taproot account: the wallet reads, reports and signs for the account's `bc1p` address. This replaces the 5.0.0 note that a BIP86 path kept its native SegWit address. The Bitcoin app (2.1.0 and later) refuses a native SegWit policy on an `86'` path, so on 5.0.x such a connection failed with `0x6a80` instead of returning a `bc1q` address.

  Bitcoin BIP49 and BIP86 accounts hand the toolbox the account address's public key, derived from the account xpub the signer already caches: `transfer` passes it to `createTransaction` and the toolbox signer exposes it as `publicKey`, so the transaction the toolbox builds carries each nested SegWit input's `redeemScript` and each taproot input's `tapInternalKey`. The Bitcoin Ledger client gains `getPublicKey()`.

- [#176](https://github.com/swapkit/wallets/pull/176) [`37260ef`](https://github.com/swapkit/wallets/commit/37260ef9e3a3c8f7a48d56e6e11a1d5939d9dcbc) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#437](https://github.com/swapkit/sdk/pull/437) [`5baea45`](https://github.com/swapkit/sdk/commit/5baea45e1595c1582e1d1911fa99177f5e8150f0) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Export `tronAddressToHex` from `@swapkit/toolboxes/tron` so hardware wallets can reuse the checksum-validated address conversion. (via @swapkit/toolboxes@6.2.0)
  - [#436](https://github.com/swapkit/sdk/pull/436) [`b7890a5`](https://github.com/swapkit/sdk/commit/b7890a5413c888b7114c512f197bd944672c5256) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Fee-bump replacements from nested segwit and taproot addresses can now be signed by external wallets (via @swapkit/toolboxes@6.2.0)
  - [#419](https://github.com/swapkit/sdk/pull/419) [`b1b908b`](https://github.com/swapkit/sdk/commit/b1b908b64f5078d7bead574c5ff45f9ce4995ee8) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Remove the CTRL (formerly XDEFI) and Leap wallet options, along with CTRL provider detection, its account-change listener and wallet-specific error codes. Update Cosmos signer documentation to refer to supported wallets. Integrations must remove CTRL and Leap from wallet configuration and use a supported wallet instead. (via @swapkit/toolboxes@6.2.0)
  - [#433](https://github.com/swapkit/sdk/pull/433) [`c52f562`](https://github.com/swapkit/sdk/commit/c52f56237e2a9149ba12a89e0c8a47fb6138c66c) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Accept PSBT inputs a wallet has already finalized. OKX Wallet finalizes inside `signPsbt` and drops `tapKeySig`, so `finalize()` threw `finalize/taproot: unknown input` and every OKX taproot send failed before broadcast. (via @swapkit/toolboxes@6.2.0)
  - [#434](https://github.com/swapkit/sdk/pull/434) [`151c624`](https://github.com/swapkit/sdk/commit/151c6247a0c84e75d365853a48630d20d746477e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Support Zcash swaps through THORChain: only transparent addresses are accepted and the ZEC minimum amount matches the THORChain dust threshold. (via @swapkit/toolboxes@6.2.0)
  - [#435](https://github.com/swapkit/sdk/pull/435) [`94a2a79`](https://github.com/swapkit/sdk/commit/94a2a79867f89b5a12f34169a20e904469a010dc) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add `tonConnect` to the SKConfig integrations type so wallets can read the TON Connect manifest URL from `SKConfig.get("integrations").tonConnect?.manifestUrl`. (via @swapkit/toolboxes@6.2.0)
  - [#430](https://github.com/swapkit/sdk/pull/430) [`9d44f87`](https://github.com/swapkit/sdk/commit/9d44f87ec8cd6ebef168a8ea64ec492f25d3d305) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/toolboxes@6.2.0)
  - [#426](https://github.com/swapkit/sdk/pull/426) [`489fa6c`](https://github.com/swapkit/sdk/commit/489fa6c90f668c65b3b7ec2a7d355449f5312ce2) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Relay support: `ProviderName.RELAY` is now available, and Relay routes resolve to the generic `swapkit` plugin for any wallet (like Flashnet, Mayan and PactSwap), which signs the route's prebuilt EVM transaction.
  - [#427](https://github.com/swapkit/sdk/pull/427) [`607fac7`](https://github.com/swapkit/sdk/commit/607fac77adfa5fc2e3bd221c71a82b2a99337b56) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - `getTHORNameCost` and `getMAYANameCost` now match on-chain pricing: the 10 RUNE / 10 CACAO registration fee already includes the first year, and each extra year costs 1.0512 (20 tor or 2000 base units per block × 5,256,000 blocks). (via @swapkit/helpers@6.1.0)
  - [#415](https://github.com/swapkit/sdk/pull/415) [`3e3dca0`](https://github.com/swapkit/sdk/commit/3e3dca0aea7625917a797c1a8183c60a47ae5574) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.1.0)
  - [#372](https://github.com/swapkit/sdk/pull/372) [`3f07d19`](https://github.com/swapkit/sdk/commit/3f07d19c90e320d1f04ce4088efa66f2edcff24d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **New `estimateTronSweepDeduction({ assetValue, recipient, memo?, timeoutMs? })`** — a bounded, recipient-aware quote-time reserve for a Tron sweep. A caller reserving a flat constant cannot see a fresh recipient's activation cost, so an address funded with exactly the sell amount swept short of activating the destination and the transfer failed on chain. (via @swapkit/toolboxes@6.1.0)
  - [#422](https://github.com/swapkit/sdk/pull/422) [`8a1e977`](https://github.com/swapkit/sdk/commit/8a1e977fc99eae87beb62390066d835a721b5c37) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Use an external UTXO signer's optional account `publicKey` consistently in `transfer`, `createTransaction` and `createReplacementTransaction`, so nested segwit and taproot inputs receive their spending metadata. The key must be a 33-byte `Uint8Array`; other values throw `toolbox_utxo_invalid_params`. (via @swapkit/toolboxes@6.1.0)
  - [#424](https://github.com/swapkit/sdk/pull/424) [`3254bf4`](https://github.com/swapkit/sdk/commit/3254bf4d7496289307c2f22edabf627f63479611) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Solana: the payer SOL check for SPL transfers that create the recipient's associated token account is now opt-in. Pass `checkPayerBalance: true` to `createTransaction` or `transfer` to get `toolbox_solana_insufficient_balance` instead of a transaction that fails simulation; by default no extra RPC calls are made and the transaction is returned as before. The recipient token account is still created with `CreateIdempotent`. (via @swapkit/toolboxes@6.0.1)

- [#171](https://github.com/swapkit/wallets/pull/171) [`2a35c24`](https://github.com/swapkit/wallets/commit/2a35c243bd32ed89686f08eed1f97bfa4b740989) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor Bitcoin wallets connect on a BIP86 path as taproot accounts: the toolbox gets the `P2TR` script type, the device signs with `SPENDTAPROOT` and the returned PSBT carries each input's `tapKeySig`, so it finalizes. Other Trezor UTXO chains still reject an `86'` path.

## 5.0.1

### Patch Changes

- [#161](https://github.com/swapkit/wallets/pull/161) [`b1ea87d`](https://github.com/swapkit/wallets/commit/b1ea87d9d9d5cd87443692f7770a9552b09f2c46) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Sign Bitcoin swaps from a legacy address on Ledger. The API attaches both `witnessUtxo` and `nonWitnessUtxo` to every input, and the device reads `witnessUtxo` as a claim that the input is segwit, so a P2PKH input under a `pkh(@0/**)` policy contradicted itself and signing failed with `0x6a80`. The field is now dropped for legacy accounts only; nested segwit still gets both.

- [#162](https://github.com/swapkit/wallets/pull/162) [`e29b91f`](https://github.com/swapkit/wallets/commit/e29b91fc24c87391bece3edc6bc485c8c04779d1) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Sign Bitcoin and Litecoin swaps from a nested segwit (P2SH-P2WPKH) address on Ledger and Trezor. The API omits `redeemScript` on P2SH-wrapped segwit inputs, which the devices tolerate — they sign such an input without it — but client-side finalization does not, so assembly failed with `inputType: sh without redeemScript` after the user had already confirmed on the device. Both PSBT signers now restore the field, and only on inputs whose scriptPubKey provably matches the redeem script derived from the signing pubkey; anything else is left untouched.

## 5.0.0

### Major Changes

- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **Built on SwapKit SDK 6 (`@swapkit/helpers`, `@swapkit/toolboxes`, `@swapkit/server` and `@swapkit/wallet-keystore` 6.0.0), which breaks public API these packages expose.**

  - `@swapkit/sdk` re-exports the SDK, so the SDK 6 removals reach its consumers: `SKConfig` `envs.isStagenet`, the `StagenetChain` enum with its chain configs, and the APIs the SDK had already deprecated. A UTXO toolbox given a `derivationPath` now needs its `scriptType` too.
  - NEAR wallets built on the NEAR toolbox (Ledger, NEAR Wallet Selector and WalletConnect) no longer have the deprecated `estimateGas`; use `estimateGasLimit`.
  - UTXO wallets fail at connect when the account address is one the SDK cannot spend from (such as P2WSH) or belongs to another chain, instead of failing at send.

### Patch Changes

- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger UTXO wallets build their toolbox with the script type of the address the device returns, so `scriptType` and `getAddressFromKeys` report the Ledger account's real type (BIP44 legacy, BIP49 nested SegWit or BIP84 native SegWit) instead of the chain default. Ledger signs by the path's wallet format, so a BIP86 path keeps its native SegWit address and is reported as such. An address the SDK cannot spend from now fails the connect with `toolbox_utxo_invalid_address` or `toolbox_utxo_unsupported_script_type`.

  Bitcoin BIP49 accounts also hand the toolbox the address's public key, derived from the account xpub the PSBT signer already caches: `transfer` passes it to `createTransaction` and the toolbox signer exposes it as `publicKey`, so the transaction the toolbox builds carries each nested SegWit input's `redeemScript`. The Bitcoin PSBT Ledger client gains `getPublicKey()`.

- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update SwapKit SDK dependencies:

  - [#421](https://github.com/swapkit/sdk/pull/421) [`f311348`](https://github.com/swapkit/sdk/commit/f311348c221764e64da368b06033f9a3c67d7a07) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add PactSwap support: `ProviderName.PACTSWAP` is now available, and PactSwap routes resolve to the generic `swapkit` plugin for any wallet (like Flashnet and Mayan), which signs the route's prebuilt EVM or Tron transaction.
  - [#400](https://github.com/swapkit/sdk/pull/400) [`d64a2a7`](https://github.com/swapkit/sdk/commit/d64a2a77fe56689abc8521a4670d57131bdf2648) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **The SDK targets mainnet only.** The stagenet/testnet switch and everything that backed it are gone: `SKConfig` `envs.isStagenet`, the `StagenetChain` enum with its chain configs, chain ids, node URLs, RPC entries and bech32 prefixes, the Zcash testnet paths in the toolbox, and the APIs that were already marked deprecated. Nodes and RPC endpoints stay configurable per chain through `SKConfig`; wallets always derive mainnet addresses. (via @swapkit/helpers@6.0.0)
  - [#410](https://github.com/swapkit/sdk/pull/410) [`89c5e68`](https://github.com/swapkit/sdk/commit/89c5e68d52c094aa8acc1356244060261549a18b) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Fix EVM network switching for extension wallets (Brave, Coinbase Wallet extension, …) on chains they don't ship by default, such as Arc. (via @swapkit/helpers@6.0.0)
  - [#420](https://github.com/swapkit/sdk/pull/420) [`ec0d02c`](https://github.com/swapkit/sdk/commit/ec0d02cf4f35de1542bbd6c92324704c7c944c46) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Solana: `createTransaction` now rejects an SPL token transfer that has to create the recipient's associated token account when the sender's SOL can't cover the network fee, the token account rent and its own rent-exempt reserve. It throws `toolbox_solana_insufficient_balance` (with `balance`, `required`, `fee`, `tokenAccountRent` and `rentReserve`) instead of returning a transaction that fails simulation with "Transaction results in an account (0) with insufficient funds for rent". `estimateTransactionFee` is unaffected. The recipient token account is now created with `CreateIdempotent`, so a transfer no longer fails if that account is created between building and broadcasting. (via @swapkit/helpers@6.0.0)
  - [#413](https://github.com/swapkit/sdk/pull/413) [`4af82d0`](https://github.com/swapkit/sdk/commit/4af82d0764c4260d0e4df5ffdd1b7809516f14f8) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Update the default `rpcUrls` for `Chain.Arc` to three public endpoints, in fallback order: the official `https://rpc.mainnet.arc.io`, `https://arc-rpc.publicnode.com` and `https://arc.drpc.org`. (via @swapkit/helpers@6.0.0)
  - [#415](https://github.com/swapkit/sdk/pull/415) [`3e3dca0`](https://github.com/swapkit/sdk/commit/3e3dca0aea7625917a797c1a8183c60a47ae5574) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@6.0.0)
  - [#394](https://github.com/swapkit/sdk/pull/394) [`bece151`](https://github.com/swapkit/sdk/commit/bece151c7a6ca3402e740e5627e070cb7900d49c) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **UTXO addresses are classified by decoding them, against the chain they belong to.** (via @swapkit/toolboxes@6.0.0)
  - [#395](https://github.com/swapkit/sdk/pull/395) [`1021a3f`](https://github.com/swapkit/sdk/commit/1021a3f7dab8efc55fba573002a16ae5c0ad3a04) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - **UTXO toolboxes encode addresses by an explicit script type, and derive all four single-key standards on Bitcoin and Litecoin: legacy (BIP44, P2PKH), nested segwit (BIP49, P2SH-P2WPKH), native segwit (BIP84, P2WPKH) and taproot (BIP86, P2TR key path).** (via @swapkit/toolboxes@6.0.0)
  - [#411](https://github.com/swapkit/sdk/pull/411) [`b5d7cf0`](https://github.com/swapkit/sdk/commit/b5d7cf0ef988a475a910620d53c588990e4766ef) Thanks [@paz-ts](https://github.com/paz-ts)! - Fix EIP-1559 fees on OP-stack chains: the `Fast` and `Fastest` fee options multiplied the priority fee without raising `maxFeePerGas`. An Optimism base fee is a few hundred wei, so the priority fee is almost the whole cap and the multiplied tip ended up above it, which made ethers reject every transaction with `priorityFee cannot be more than maxFee`. Both fields now scale together, and the cap is clamped to the tip. (via @swapkit/toolboxes@6.0.0)
  - [#408](https://github.com/swapkit/sdk/pull/408) [`93dc581`](https://github.com/swapkit/sdk/commit/93dc581bf236eb2823337939ed6c41ce1fec8fad) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Replace the default `rpcUrls` entry for `Chain.Arc` with the Arc mainnet QuickNode RPC (via @swapkit/helpers@5.4.2)
  - [#406](https://github.com/swapkit/sdk/pull/406) [`ed678ed`](https://github.com/swapkit/sdk/commit/ed678edfe26d66134db63fbe8d9891168f70e7d8) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update generated token lists. (via @swapkit/helpers@5.4.2)
  - …and 1 more dependency change

- [#159](https://github.com/swapkit/wallets/pull/159) [`2647ccb`](https://github.com/swapkit/wallets/commit/2647ccb8efe7fd6adf54f2b6ad57073a3300051e) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Trezor UTXO wallets build their toolboxes with the script type the account path states (BIP44 legacy, BIP49 nested SegWit, BIP84 native SegWit), so `scriptType` and `getAddressFromKeys` report the Trezor account's real type instead of the chain default. Paths, addresses and device signing are unchanged.

## 4.11.0

### Minor Changes

- [#151](https://github.com/swapkit/wallets/pull/151) [`7abc5ef`](https://github.com/swapkit/wallets/commit/7abc5ef5be20ce512cf5ed13a7efa38e945dcc97) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Add Arc (`Chain.Arc`, chain id 5042) to the Trezor connector. Trezor ships a signed network definition for chain 5042 (name `Arc`, symbol `USDC`, slip44 60), so the device shows the network and the native gas token correctly without any extra handling.

  Fix EIP-1559 detection in the Trezor EVM signer: it treated a zero-wei priority fee as missing fee data and failed the transaction with `wallet_missing_params`. Arc pays a tip of a few wei, and an idle RPC reports zero. The signer now checks whether the fee fields are present instead of whether they are non-zero.

### Patch Changes

- [#152](https://github.com/swapkit/wallets/pull/152) [`b9f735c`](https://github.com/swapkit/wallets/commit/b9f735cd730385a752a32ccb5575e58c154a75d5) Thanks [@hippocampusSK](https://github.com/hippocampusSK)! - Ledger EVM: clear-sign ERC20 approvals on ARC, a chain the Ethereum app doesn't know yet.

  The app rejects ERC20 descriptors for chains missing from its hardcoded network table with `INCORRECT_DATA` (0x6a80) before the transaction is displayed, which made every approve on ARC fail with `toolbox_evm_error_sending_transaction`. Handling that error alone was not enough: without the token descriptor the app's internal ERC20 plugin falls back, and the device then demands blind signing for an approve it could otherwise decode.

  We now register ARC on the device the way Ledger Live does, before the first signature and once per client. First load the PKI certificate for the `network` key usage, since recent app versions verify network descriptors against a certificate loaded at runtime rather than a key baked into the firmware. Then send the Ledger-signed network descriptor from the Crypto Assets List (`PROVIDE_NETWORK_INFORMATION`, app >= 1.13.0) and its icon, re-sending the configuration if the icon is refused because a rejected icon makes the app drop the network it just registered. No other chain changes behaviour.

  Both blind-signing fallbacks are scoped to Arc. On Arc, an `INCORRECT_DATA` the metadata can be blamed for, or a Ledger asset list we cannot reach, falls back to signing without metadata and warns. Every other chain keeps throwing exactly as before, so an outage — or someone blocking Ledger's domain — cannot silently turn an ERC20 approve into a blind signature.

  Also bumps `@ledgerhq/hw-app-eth` to 7.8.18. No API changes on the surface we use; the only signature difference is an extra optional constructor argument.

## 4.10.0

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

## 4.9.34

### Patch Changes

- [#146](https://github.com/swapkit/wallets/pull/146) [`4edcebe`](https://github.com/swapkit/wallets/commit/4edcebe5b8b7cf6f3f4e057630c37b8a65ddb013) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#376](https://github.com/swapkit/sdk/pull/376) [`b1a722a`](https://github.com/swapkit/sdk/commit/b1a722afc2aa41c27b74c041cc0521d350a68b18) Thanks [@towanTG](https://github.com/towanTG)! - SwapKitPlugin: accept the canonical HyperCore USDC HIP-1 identifier (`HYPE.USDC-USDC:0x6d1e7cde53ba9467b783cb7c530ce054`) that the API now emits for Hype sendAsset routes, alongside the legacy HyperEVM ERC-20 form (`HYPE.USDC-0xb88339…`). Previously such routes were rejected with `plugin_swapkit_invalid_transaction`. (via @swapkit/plugins@5.0.5)
  - Update generated token lists. (via @swapkit/plugins@5.0.5)
  - [`1c3d941`](https://github.com/swapkit/sdk/commit/1c3d941eecfe123aa29fd34cd710f848fcb1122f) Thanks [@ice-chillios](https://github.com/ice-chillios)! - **Derived addresses change for a non-zero index or an explicit derivation path.** Index 0 without a path is unchanged everywhere, which is why this ships as a minor rather than a major. EVM (every chain, including the OP-stack ones) declared `derivationPath` and `index` and read neither, so every phrase collapsed onto `m/44'/60'/0'/0/0`. Sui and Ripple had no path or index parameter at all and always used their library's default path. Cardano applied `index` to the address index but never read `derivationPath` and hardcoded the account to 0. Zcash overwrote the last slot of an explicit path with `index`. All of these now honour supported values, so the address returned for a non-zero index — or for an explicit path — differs from earlier versions. Nothing is lost: the funds stay at the previous address, which is unchanged and still reachable by requesting index 0 with no path. Cached addresses, saved address books, deposit instructions and in-flight quotes built against the old behaviour will no longer match, so audit anything that persisted an address before upgrading. (via @swapkit/helpers@5.2.0)
  - Update generated token lists. (via @swapkit/helpers@5.2.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.5)
  - Update generated token lists. (via @swapkit/tokens@5.0.4)
  - Update generated token lists. (via @swapkit/helpers@5.2.1)

## 4.9.33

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

## 4.9.32

### Patch Changes

- [#141](https://github.com/swapkit/wallets/pull/141) [`bcafa97`](https://github.com/swapkit/wallets/commit/bcafa9727e3bf6f5e246950c486c41605cbcd7f0) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - Update generated token lists. (via @swapkit/helpers@5.0.2)
  - [#363](https://github.com/swapkit/sdk/pull/363) [`7b9f214`](https://github.com/swapkit/sdk/commit/7b9f2145e8644975620db1f2b39775c33cb40d20) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore balances are now API-first: `getBalance` queries the SwapKit (via @swapkit/toolboxes@5.1.0)
  - [#366](https://github.com/swapkit/sdk/pull/366) [`c64be1d`](https://github.com/swapkit/sdk/commit/c64be1d700ef8855495ca9d7ef0ebe18f46687ee) Thanks [@towanTG](https://github.com/towanTG)! - HyperCore chain-query balances take decimals from Hyperliquid spotMeta (via @swapkit/toolboxes@5.1.0)
  - Update generated token lists. (via @swapkit/toolboxes@5.1.0)
  - Update generated token lists. (via @swapkit/tokens@5.0.2)
  - Update generated token lists. (via @swapkit/tokens@5.0.1)
  - Update generated token lists. (via @swapkit/helpers@5.0.1)

## 4.9.31

### Patch Changes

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

## 4.9.30

### Patch Changes

- [#125](https://github.com/swapkit/wallets/pull/125) [`6d704c8`](https://github.com/swapkit/wallets/commit/6d704c8ce8e42d5f828bd017058796ded9e867e0) Thanks [@towanTG](https://github.com/towanTG)! - Fix Trezor Zcash serialized-tx fallback signing rejecting transactions after the NU6.3 "Ironwood" network upgrade: the consensus branch id is now taken dynamically from the transaction (`tx.consensusBranchId`) instead of a hardcoded `ZcashConsensusBranchId.NU6`, matching the PCZT signing path.

## 4.9.29

### Patch Changes

- [#123](https://github.com/swapkit/wallets/pull/123) [`5948313`](https://github.com/swapkit/wallets/commit/59483130c1e550e8cb18753c6c0dbea80a0ddbfe) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#335](https://github.com/swapkit/sdk/pull/335) [`d724200`](https://github.com/swapkit/sdk/commit/d7242000b765b5090013740dab893960bee1744c) Thanks [@towanTG](https://github.com/towanTG)! - Support the Zcash NU6.3 "Ironwood" network upgrade (mainnet activation at block 3,428,143, ~2026-07-28; testnet activated 2026-07-01). (via @swapkit/toolboxes@4.28.0)
  - Update generated token lists. (via @swapkit/toolboxes@4.28.0)
  - Update generated token lists. (via @swapkit/tokens@4.4.1)
  - Update generated token lists. (via @swapkit/helpers@4.20.1)

## 4.9.28

### Patch Changes

- [#120](https://github.com/swapkit/wallets/pull/120) [`67e51a3`](https://github.com/swapkit/wallets/commit/67e51a3adfcd9bda5ceb3fb5e8aed9b9f316bbe5) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#340](https://github.com/swapkit/sdk/pull/340) [`13fc5d3`](https://github.com/swapkit/sdk/commit/13fc5d399e7bd3cf0b64326c0b97066a22ff8a2e) Thanks [@towanTG](https://github.com/towanTG)! - Load environment-specific static assets and add the SwapKit token search endpoint. (via @swapkit/helpers@4.20.0)

## 4.9.27

### Patch Changes

- [#116](https://github.com/swapkit/wallets/pull/116) [`83cc493`](https://github.com/swapkit/wallets/commit/83cc49378a19588b49f4fe370c096f8f053969fd) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update SwapKit SDK dependencies:

  - [#338](https://github.com/swapkit/sdk/pull/338) [`b93b9cd`](https://github.com/swapkit/sdk/commit/b93b9cd04730e728cb2c9de0b7e1e19a0951e46b) Thanks [@towanTG](https://github.com/towanTG)! - Allow already-fetched Aleo records to be passed directly to `unshield({ records })` as an alternative to the transaction-scoped `unshield({ transactionId })` form. Callers that fetch records for display (e.g. a wallet UI showing shielded balances from known swap-delivery transactions via `getRecords`) can unshield those exact records without a second lookup. Spent records are filtered out; the split/fee-record/prove/broadcast flow and the `splitTransactionId` resume semantics are unchanged. (via @swapkit/toolboxes@4.27.0)

## 4.9.26

### Patch Changes

- [#114](https://github.com/swapkit/wallets/pull/114) [`a5b2da2`](https://github.com/swapkit/wallets/commit/a5b2da283f8c4175258361b179734953c8400833) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#336](https://github.com/swapkit/sdk/pull/336) [`82ddf32`](https://github.com/swapkit/sdk/commit/82ddf329eba718c23239bdea60dc070f4c8b4b34) Thanks [@towanTG](https://github.com/towanTG)! - Upgrade `@stellar/stellar-sdk` from 15.1.0 to 16.1.0 to fix Stellar in browser bundles. v15 mapped the `browser` export condition to a minified UMD bundle, so bundlers like Vite resolved a namespace without named exports — every lazy `const { Keypair } = await import("@stellar/stellar-sdk")` yielded `undefined` in the browser. The fallout was silent: XLM keystore wallets registered with an empty address, `getBalance` failed with `toolbox_stellar_account_not_found` without a Horizon call ever firing, and transaction signing (including the trustline approval flow) was broken in web apps, while Node/Bun (and therefore all tests) resolved the `default` condition and worked. v16 ships native ESM with no `browser` condition, restoring correct named-export resolution everywhere. No SwapKit API changes. (via @swapkit/toolboxes@4.26.1)
  - Update generated token lists. (via @swapkit/toolboxes@4.26.1)
  - Update generated token lists. (via @swapkit/tokens@4.3.5)
  - Update generated token lists. (via @swapkit/helpers@4.19.1)

## 4.9.25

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

## 4.9.24

### Patch Changes

- [#109](https://github.com/swapkit/wallets/pull/109) [`8a29aa8`](https://github.com/swapkit/wallets/commit/8a29aa817cff49ac2dac73fc8af055e64b080012) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#317](https://github.com/swapkit/sdk/pull/317) [`41978a5`](https://github.com/swapkit/sdk/commit/41978a5601851ff5a72cb2a59495294dd04059a2) Thanks [@towanTG](https://github.com/towanTG)! - Replace dead THORChain default endpoints (thorchain.network, Nine Realms) with the official Liquify public gateway (gateway.liquify.com) for THORNode API, Tendermint RPC and Midgard (via @swapkit/helpers@4.16.2)
  - [#315](https://github.com/swapkit/sdk/pull/315) [`b42ef37`](https://github.com/swapkit/sdk/commit/b42ef37d2510ffa6ffaf5f9e36ad13fa4881bbf7) Thanks [@towanTG](https://github.com/towanTG)! - Rename Robinhood Chain string identifier from RBH to HOOD. `Chain.Robinhood` now equals `"HOOD"`, the gas asset identifier is `HOOD.ETH`, and the EVM toolbox export is `HOODToolbox` (previously `RBHToolbox`). Chain ID (4663) and all other chain config values are unchanged. Anyone consuming the short-lived `"RBH"` string or `RBHToolbox` export from 4.16.0 must switch to `"HOOD"` / `HOODToolbox`. (via @swapkit/toolboxes@4.23.0)
  - [#313](https://github.com/swapkit/sdk/pull/313) [`d800a41`](https://github.com/swapkit/sdk/commit/d800a41b60219f2e792fd9e68761b4ae87240d4c) Thanks [@towanTG](https://github.com/towanTG)! - Add support for Robinhood Chain (RBH) — an Ethereum-compatible Arbitrum Orbit L2 (chain ID 4663) with ETH as the native gas token. Includes chain config, EVM toolbox (RBHToolbox), gas asset resolution (RBH.ETH), wallet network params, and explorer URLs via Blockscout. Default RPC is the public endpoint; production apps should configure a provider endpoint (e.g. QuickNode robinhood-mainnet) via SKConfig.setRpcUrl. (via @swapkit/helpers@4.16.0)
  - [#308](https://github.com/swapkit/sdk/pull/308) [`e83807a`](https://github.com/swapkit/sdk/commit/e83807a134cd844a2d6133444112142447918bab) Thanks [@towanTG](https://github.com/towanTG)! - Handle Stellar routes in the SwapKit plugin swap dispatch: decode the base64 transaction envelope XDR from the swap response and sign-and-broadcast it via the connected wallet. (via @swapkit/plugins@4.6.58)
  - [#309](https://github.com/swapkit/sdk/pull/309) [`2cbca65`](https://github.com/swapkit/sdk/commit/2cbca65b786d9fb7e188b1fff36107887e963d3c) Thanks [@towanTG](https://github.com/towanTG)! - Return reserve-aware XLM balances, preserve Stellar issuer casing, and support USDC payments and trustline transactions. (via @swapkit/plugins@4.6.58)
  - Validate Zcash Sprout, Sapling, and unified addresses while keeping transaction creation limited to transparent addresses. (via @swapkit/toolboxes@4.20.2)
  - Validate Zcash Sprout, Sapling, and unified addresses while keeping transaction creation limited to transparent addresses.

## 4.9.23

### Patch Changes

- [#106](https://github.com/swapkit/wallets/pull/106) [`dbd9bd4`](https://github.com/swapkit/wallets/commit/dbd9bd48b205d06f5d679fe133d44b397d88cbe9) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - Accept base-10 and hex integer EVM-compatible transaction values, expose shared value parsing helpers, and add TRON/TON quote tx types.
  - [#294](https://github.com/swapkit/sdk/pull/294) [`01a1d86`](https://github.com/swapkit/sdk/commit/01a1d869ec879ee80f4118719d7746c1b4f8e9bf) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Leaner published bundles: externalize sibling `@swapkit/*` workspace packages and enable ESM code-splitting for every package (builder change in `@swapkit/tools-builder`).
  - [#299](https://github.com/swapkit/sdk/pull/299) [`78d430d`](https://github.com/swapkit/sdk/commit/78d430df03f86dfe2cea5dd4bdc5884de5ba1529) Thanks [@towanTG](https://github.com/towanTG)! - Fail TRC-20 transaction creation when both Tron energy probes fail instead of falling back to a hardcoded 65k energy estimate. (via @swapkit/toolboxes@4.20.0)
  - Accept base-10 and hex integer EVM-compatible transaction values, expose shared value parsing helpers, and add TRON/TON quote tx types. (via @swapkit/helpers@4.15.3)

## 4.9.22

### Patch Changes

- [#102](https://github.com/swapkit/wallets/pull/102) [`ce62c4d`](https://github.com/swapkit/wallets/commit/ce62c4d952760117ee2fa4def058b51bf47f0ce4) Thanks [@towanTG](https://github.com/towanTG)! - Default Trezor Connect to auto core mode and use Trezor's serialized EVM transaction output.

## 4.9.21

### Patch Changes

- [#99](https://github.com/swapkit/wallets/pull/99) [`5bdec3a`](https://github.com/swapkit/wallets/commit/5bdec3ab5f3ae14010e34c902631f952fd23e219) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#290](https://github.com/swapkit/sdk/pull/290) [`4e7d2d7`](https://github.com/swapkit/sdk/commit/4e7d2d72b4c1254d16a8a6084843bd49d0795b3b) Thanks [@olegpetroveth](https://github.com/olegpetroveth)! - Add TON native balance sweep. `createTransaction`/`transfer` accept a `sweep` flag that sets the `CARRY_ALL_REMAINING_BALANCE | IGNORE_ERRORS` send mode so the wallet sends its full balance minus fees. `TONTransactionMessage` gains an optional `sendMode` override (read per-transfer from the first message by `sign`/`estimateTransactionFee`). Sweep is native-only; jetton sweeps throw. (via @swapkit/toolboxes@4.19.0)
  - [#288](https://github.com/swapkit/sdk/pull/288) [`3172029`](https://github.com/swapkit/sdk/commit/3172029e6349e82b128719a640604ef89e4645ab) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add Linea (`59144`) and Plasma (`9745`) EVM chains: chain/chainId enums, chain configs, and EVM toolbox wiring. (via @swapkit/toolboxes@4.18.0)
  - [#247](https://github.com/swapkit/sdk/pull/247) [`f3888bf`](https://github.com/swapkit/sdk/commit/f3888bf4695cdef3353557f2494034acc178c67d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Bump `@aptos-labs/ts-sdk` from 1.34.0 to 7.0.1. v7 is ESM-only and requires Node 22+. Adds two `AptosConfig` parameters required by v7: `network: Network.MAINNET` (custom endpoints now require an explicit network) and `clientConfig: { http2: false }` (Bun's HTTP/2 client isn't mature; v7 warns at construction otherwise). No public API change in our usage. (via @swapkit/toolboxes@4.18.0)
  - [#287](https://github.com/swapkit/sdk/pull/287) [`19133e3`](https://github.com/swapkit/sdk/commit/19133e3c212cb0a8854698dc041b5487b9790175) Thanks [@ochhii1337](https://github.com/ochhii1337)! - Allow handling for hex strings in Tron toolbox memos (via @swapkit/toolboxes@4.18.0)
  - [#278](https://github.com/swapkit/sdk/pull/278) [`02cec19`](https://github.com/swapkit/sdk/commit/02cec190fa5688a75be4ec00d9fdf33f871a7962) Thanks [@towanTG](https://github.com/towanTG)! - Add `localMode` to SKConfig for routing quote and swap requests to locally running API services. When enabled, quote requests go to `http://localhost:3000` and swap requests to `http://localhost:3001` by default (both configurable via `quoteUrl`/`swapUrl`), while all other endpoints keep using the configured `apiUrl`. (via @swapkit/helpers@4.15.0)
  - [#277](https://github.com/swapkit/sdk/pull/277) [`731e9c1`](https://github.com/swapkit/sdk/commit/731e9c18dfa8bb9b289699a9baee8456d4e4ad30) Thanks [@GiMa-SwapKit](https://github.com/GiMa-SwapKit)! - Optimize Sui `createTransaction` by setting gas price, gas budget, and gas payment refs before building transactions, reducing internal Sui SDK RPC round trips for native and token transfers. (via @swapkit/toolboxes@4.17.6)

## 4.9.20

### Patch Changes

- [#91](https://github.com/swapkit/wallets/pull/91) [`833d967`](https://github.com/swapkit/wallets/commit/833d967d7b5dbd492b88e5161356132be2dbe3fd) Thanks [@towanTG](https://github.com/towanTG)! - Update SwapKit SDK dependencies:

  - [#274](https://github.com/swapkit/sdk/pull/274) [`d0a20af`](https://github.com/swapkit/sdk/commit/d0a20afe503343174c792a74f20102d9d06baa64) Thanks [@towanTG](https://github.com/towanTG)! - Ship `CHANGELOG.md` in the published package. Each package now lists `CHANGELOG.md` in its `files`, so the changelog ships in the npm tarball alongside `dist/`. Consumers (e.g. the wallets release tooling) can read the underlying SDK changes directly from `node_modules` instead of fetching them from the private GitHub repo.
  - [#272](https://github.com/swapkit/sdk/pull/272) [`5708090`](https://github.com/swapkit/sdk/commit/57080902b1a377dc5f2dd1c99101da0f5ab63de2) Thanks [@towanTG](https://github.com/towanTG)! - Prefer a user-configured TON RPC URL (via SKConfig) over the Orbs-discovered endpoint. Previously the TON toolbox always used Orbs and only fell back to the configured URL when Orbs failed, so a configured endpoint was ignored. Orbs auto-discovery remains the default when no TON RPC URL is configured (the chain-config default is empty). (via @swapkit/toolboxes@4.17.4)
  - [#269](https://github.com/swapkit/sdk/pull/269) [`d62628e`](https://github.com/swapkit/sdk/commit/d62628ec4e3791cfff7844720a87918db6494749) Thanks [@towanTG](https://github.com/towanTG)! - Resolve the Sui client RPC endpoint via getRPCUrl(Chain.Sui) so SKConfig-configured URLs are respected, instead of hardcoding the @mysten/sui public fullnode. (via @swapkit/toolboxes@4.17.3)
  - [#271](https://github.com/swapkit/sdk/pull/271) [`fe7a345`](https://github.com/swapkit/sdk/commit/fe7a3455b1e5d3123aeb59705f85f66220899960) Thanks [@towanTG](https://github.com/towanTG)! - Resolve the Sui client RPC endpoint with getRPCUrlSync (configured URL, no network health-check) instead of getRPCUrl, which could throw helpers_chain_rpc_connection_failed when the health-check failed. (via @swapkit/toolboxes@4.17.3)

## 4.9.19

### Patch Changes

- [#89](https://github.com/swapkit/wallets/pull/89) [`30cc7ff`](https://github.com/swapkit/wallets/commit/30cc7ff52de4481159be19a9b9c99d85fce24020) Thanks [@towanTG](https://github.com/towanTG)! - Bump SwapKit runtime dependencies to the latest published versions.

## 4.9.18

### Patch Changes

- [#82](https://github.com/swapkit/wallets/pull/82) [`198943e`](https://github.com/swapkit/wallets/commit/198943e244b02bde58d20054da710a5e4943190c) Thanks [@towanTG](https://github.com/towanTG)! - Bump SwapKit runtime dependencies to the latest published versions.

## 4.9.17

### Patch Changes

- [#78](https://github.com/swapkit/wallets/pull/78) [`e02506a`](https://github.com/swapkit/wallets/commit/e02506a46f206844d307a66c20d23656f9795091) Thanks [@towanTG](https://github.com/towanTG)! - Sign Ledger Tron transactions using raw_data_hex instead of the JSON transaction object.

## 4.9.16

### Patch Changes

- [`888e661`](https://github.com/swapkit/wallets/commit/888e661b9a73899bbf5e096a1664d2b7d44d8800) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Broadcast Trezor's exact serialized Zcash transfer transaction instead of reserializing through the toolbox.

## 4.9.15

### Patch Changes

- [#74](https://github.com/swapkit/wallets/pull/74) [`7d6830d`](https://github.com/swapkit/wallets/commit/7d6830da9f6cd9eb0fba47486d4c281e8dcefd7f) Thanks [@towanTG](https://github.com/towanTG)! - Fix Trezor Zcash PSBT signing by preserving route transaction ids and broadcasting the signed Trezor transaction.

## 4.9.14

### Patch Changes

- [#71](https://github.com/swapkit/wallets/pull/71) [`abb3269`](https://github.com/swapkit/wallets/commit/abb32696836fad55dfbf6ab067611c797add1125) Thanks [@towanTG](https://github.com/towanTG)! - Bump published SwapKit dependencies to the latest release set.

- [#73](https://github.com/swapkit/wallets/pull/73) [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3) Thanks [@towanTG](https://github.com/towanTG)! - Bump published SwapKit dependencies to the latest release set.

- [#73](https://github.com/swapkit/wallets/pull/73) [`f9b747b`](https://github.com/swapkit/wallets/commit/f9b747beff9aa4619c1ec01a67d3f092c0e6ccf3) Thanks [@towanTG](https://github.com/towanTG)! - Pass previous transaction refs into Trezor serialized UTXO signing and force web connect mode on localhost.

## 4.9.13

### Patch Changes

- [`ab59810`](https://github.com/swapkit/wallets/commit/ab5981024e748822c261882b1dc5cf51e3ddf1ab) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Fix Ledger EVM approval signing by reusing the Ledger transport during signing and parsing legacy EIP-155 signature values correctly. Also refresh SwapKit package dependencies used by the wallet packages.

## 4.9.12

### Patch Changes

- [#66](https://github.com/swapkit/wallets/pull/66) [`0f68485`](https://github.com/swapkit/wallets/commit/0f684855cd5b75759cf073bf29414fa5755ba1fa) Thanks [@towanTG](https://github.com/towanTG)! - Initialize the Ledger Bitcoin app when requesting UTXO extended public keys before wallet connect.

## 4.9.11

### Patch Changes

- [#58](https://github.com/swapkit/wallets/pull/58) [`39128e4`](https://github.com/swapkit/wallets/commit/39128e42df687b3bb1d765ae149a8297afc16a1c) Thanks [@towanTG](https://github.com/towanTG)! - Enable Trezor DASH direct signing through the serialized UTXO signing path.

## 4.9.10

### Patch Changes

- [#53](https://github.com/swapkit/wallets/pull/53) [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84) Thanks [@towanTG](https://github.com/towanTG)! - Expose Ledger and Trezor UTXO extended public key lookup through the shared wallet-core hook and allow connecting hardware UTXO wallets with a preselected address.

- [#53](https://github.com/swapkit/wallets/pull/53) [`471c5c3`](https://github.com/swapkit/wallets/commit/471c5c34fdbbce88ee12ce666456ad4c05f2cf84) Thanks [@towanTG](https://github.com/towanTG)! - Request Ledger Litecoin account xpubs with the Litecoin xpub version so hardware address derivation can decode the key correctly.

## 4.9.9

### Patch Changes

- [#51](https://github.com/swapkit/wallets/pull/51) [`dd362ca`](https://github.com/swapkit/wallets/commit/dd362ca1c9597e39ac7ca573624f2e5cf0e3fb9c) Thanks [@towanTG](https://github.com/towanTG)! - Add CTRL THORChain and Maya sign-and-broadcast transaction support, resolve CTRL providers through both `window.ctrl` and documented `window.xfi` injections, send CTRL Bitcoin PSBT requests with the callback-compatible params shape, broadcast CTRL Bitcoin PSBTs through the extension without local finalization, and wire Ledger THORChain through the toolbox signer path.

## 4.9.8

### Patch Changes

- [`ec5af35`](https://github.com/swapkit/wallets/commit/ec5af3585d793bcaa6abe61c1bf4b4d50d85953e) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Add default Trezor Connect manifest and WebUSB popup fallbacks, and fix wallet declaration builds after provider type updates.

## 4.9.7

### Patch Changes

- [#48](https://github.com/swapkit/wallets/pull/48) [`6feb513`](https://github.com/swapkit/wallets/commit/6feb51351cc54514ba6362d790987cb3b77d0812) Thanks [@towanTG](https://github.com/towanTG)! - Add Trezor BTC/LTC PSBT signing support for V3 direct UTXO swaps, and dispose Trezor sessions on wallet disconnect.

## 4.9.6

### Patch Changes

- [#46](https://github.com/swapkit/wallets/pull/46) [`3c4e059`](https://github.com/swapkit/wallets/commit/3c4e05940bc735f95648e746dd706944294102b0) Thanks [@towanTG](https://github.com/towanTG)! - Fix Ledger BTC/LTC PSBT signing by normalizing derivation paths, preserving existing input derivation metadata, and avoiding premature transaction finalization inside the Ledger signer.

## 4.9.5

### Patch Changes

- [`4499da0`](https://github.com/swapkit/wallets/commit/4499da06f6077b097e1c1d70906350ac764bfece) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - bump deps for all sk

## 4.9.4

### Patch Changes

- [#38](https://github.com/swapkit/wallets/pull/38) [`8d52c70`](https://github.com/swapkit/wallets/commit/8d52c70e8aa428a9f717311d68b8e7dc9237c194) Thanks [@mfaizan1](https://github.com/mfaizan1)! - Fix Trezor BCH transaction signing: send the prefixed CashAddr to Trezor as the output address while comparing prefix-stripped values for change-output detection. Also enrich the `wallet_trezor_failed_to_sign_transaction` error with `code` and the raw `payload` so failures can be diagnosed.

## 4.9.3

### Patch Changes

- [#36](https://github.com/swapkit/wallets/pull/36) [`f2a042b`](https://github.com/swapkit/wallets/commit/f2a042b90f0c1ed41ed8ca931567fe360cb69f6e) Thanks [@ice-chillios](https://github.com/ice-chillios)! - bump deps

## 4.9.2

### Patch Changes

- [#34](https://github.com/swapkit/wallets/pull/34) [`3104442`](https://github.com/swapkit/wallets/commit/31044425a5753c4436f806379d427d2aa3050158) Thanks [@towanTG](https://github.com/towanTG)! - Update shared `@swapkit/*` dependency ranges to the latest published versions used in this monorepo.

## 4.9.1

### Patch Changes

- [#31](https://github.com/swapkit/wallets/pull/31) [`ef5f220`](https://github.com/swapkit/wallets/commit/ef5f22005c99f71071205fa7b9b1820ace5a8c8c) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.20,@swapkit/toolboxes@4.15.7

## 4.9.0

### Minor Changes

- [#29](https://github.com/swapkit/wallets/pull/29) [`6d9b39c`](https://github.com/swapkit/wallets/commit/6d9b39c8bf2baf07cfcd320eeb45533dcec3dd27) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add an optional `transport` option to `connectLedger`, allowing Node and other non-browser consumers to pass their own `@ledgerhq/hw-transport` instance:

  ```ts
  import { ledgerWallet } from "@swapkit/wallet-hardware/ledger";
  import TransportNodeHidSingleton from "@ledgerhq/hw-transport-node-hid-singleton";

  const transport = await TransportNodeHidSingleton.default.open(null);

  await ledgerWallet.connectLedger.connectWallet({ addChain })(
    chains,
    derivationPath,
    { transport }
  );
  ```

  When `transport` is omitted, the existing WebHID / WebUSB flow is used exactly as before, so web consumers need no changes. `node-hid` is not added as a runtime dependency; consumers bring their own transport.

## 4.8.4

### Patch Changes

- [#27](https://github.com/swapkit/wallets/pull/27) [`09e8bb6`](https://github.com/swapkit/wallets/commit/09e8bb63ad97f19504f4a1c19630eec4bc2f1dfe) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.19,@swapkit/toolboxes@4.15.6

## 4.8.3

### Patch Changes

- [#25](https://github.com/swapkit/wallets/pull/25) [`81053d0`](https://github.com/swapkit/wallets/commit/81053d0a35fb9170e87bd38128f23d6a666621f6) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.18,@swapkit/toolboxes@4.15.5

## 4.8.2

### Patch Changes

- [`851cbdc`](https://github.com/swapkit/wallets/commit/851cbdcb15500e673c56fedacd7f473f7887b9db) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Publish TypeScript sources alongside dist output so Bun source export conditions resolve in published packages.

## 4.8.1

### Patch Changes

- [`380809d`](https://github.com/swapkit/wallets/commit/380809d50647cd03c472a1caf105ebfa82a57d34) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Declare ledger-bitcoin as a direct hardware wallet dependency for Ledger UTXO PSBT signing.

## 4.8.0

### Minor Changes

- [#21](https://github.com/swapkit/wallets/pull/21) [`159098d`](https://github.com/swapkit/wallets/commit/159098d3acbf75e0739115dab7fbe0ad17b17dd2) Thanks [@towanTG](https://github.com/towanTG)! - Add account-aware UTXO HD discovery methods for hardware wallets. Ledger, Trezor, and KeepKey now expose `getExtendedPublicKeyInfo`, account-aware `deriveAddressAtIndex`, and batched `deriveAddresses`, while dependencies are bumped to the SDK versions that provide shared UTXO HD helpers.

- [#21](https://github.com/swapkit/wallets/pull/21) [`e87714a`](https://github.com/swapkit/wallets/commit/e87714a6e48aeff85674b7647b7b1a2943969b6b) Thanks [@towanTG](https://github.com/towanTG)! - Ledger UTXO V3 swap-flow signers:

  - **BTC + LTC** via the modern `ledger-bitcoin` AppClient (`signPsbt` with `DefaultWalletPolicy`). The new client injects `PSBT_IN_BIP32_DERIVATION` per input using `app.getMasterFingerprint()` + the user's known derivation path (single-address account: same path for every input + change), then merges the partial signatures back into the PSBT and finalises.
  - **BCH + DOGE + DASH** via a new legacy adapter that pulls `nonWitnessUtxo` (full prior-tx hex) out of the V3 PSBT, re-encodes via `RawTx.encode`, and feeds the existing `@ledgerhq/hw-app-btc.createPaymentTransaction` path. No prev-tx network fetch needed — the API PSBT carries everything.
  - **ZEC** stays on the existing bespoke `signPCZT` path for now.

  Bespoke `transfer` and the HD-wallet helpers (`deriveAddressAtIndex`, `transferFromMultipleAddresses`, `getExtendedPublicKey`) are retained for back-compat — the V3 path is additive via the toolbox-synthesised `signAndBroadcastTransaction`.

  `directSigningSupport` flipped to `true` for BTC, LTC, BCH, DOGE, DASH on Ledger.

  New deps: `ledger-bitcoin@0.3.0`, `@scure/bip32@2.0.1`.

### Patch Changes

- [#19](https://github.com/swapkit/wallets/pull/19) [`f181e26`](https://github.com/swapkit/wallets/commit/f181e26a24861d5b08284c583ab85e9fcfdd2008) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.13,@swapkit/toolboxes@4.15.0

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

## 4.6.3

### Patch Changes

- [`13bf898`](https://github.com/swapkit/wallets/commit/13bf898e4899ddb707faf711f8b8f355daa4635c) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Pin @swapkit/\* core dependency versions via root `overrides` to prevent transitive version drift, and bump to latest: @swapkit/core@4.4.10, @swapkit/helpers@4.12.8, @swapkit/plugins@4.6.24, @swapkit/server@4.2.35, @swapkit/toolboxes@4.14.3, @swapkit/wallet-core@4.1.28, @swapkit/wallet-keystore@4.3.16

## 4.6.2

### Patch Changes

- [#3](https://github.com/swapkit/wallets/pull/3) [`b4cdf9f`](https://github.com/swapkit/wallets/commit/b4cdf9f103ed527b970f0217f0da74433afb99bf) Thanks [@github-actions](https://github.com/apps/github-actions)! - Update core dependencies: @swapkit/core@4.4.9,@swapkit/helpers@4.12.7,@swapkit/plugins@4.6.23,@swapkit/server@4.2.34,@swapkit/toolboxes@4.14.2,@swapkit/wallet-core@4.1.27,@swapkit/wallet-keystore@4.3.15

## 4.6.1

### Patch Changes

- [`b7087d7`](https://github.com/swapkit/wallets/commit/b7087d79f8c105a163825c21a512d33cfe9049ab) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Update core dependencies from SDK release

## 4.6.0

### Minor Changes

- Migrate all dependencies from @swapkit-dev to @swapkit org; inline wallet-core and wallet-keystore packages

## 4.5.6

### Patch Changes

- Updated dependencies [[`686341c`](https://github.com/swapkit/sdk/commit/686341cc66cc09b6389d19f57787203c72566ff8)]:
  - @swapkit-dev/toolboxes@4.11.2
  - @swapkit-dev/helpers@4.11.0

## 4.5.5

### Patch Changes

- Updated dependencies [[`f661bbe`](https://github.com/swapkit/sdk/commit/f661bbe11f4b4562ecebbfd1f6a024f5ecbb35ad)]:
  - @swapkit-dev/toolboxes@4.11.1
  - @swapkit-dev/helpers@4.11.0

## 4.5.4

### Patch Changes

- Updated dependencies [[`9804504`](https://github.com/swapkit/sdk/commit/9804504d0500d2a30dcc2677dba084a8a77cbcc7), [`997361a`](https://github.com/swapkit/sdk/commit/997361a6dabb079731268785c76d92e8e022b2be), [`9804504`](https://github.com/swapkit/sdk/commit/9804504d0500d2a30dcc2677dba084a8a77cbcc7)]:
  - @swapkit-dev/toolboxes@4.11.0
  - @swapkit-dev/helpers@4.11.0
  - @swapkit-dev/wallet-core@4.1.19

## 4.5.3

### Patch Changes

- Updated dependencies [[`c2de41f`](https://github.com/swapkit/sdk/commit/c2de41f9773f0814a11d3ec0d191598b253d67da)]:
  - @swapkit-dev/toolboxes@4.10.3
  - @swapkit-dev/helpers@4.10.7
  - @swapkit-dev/wallet-core@4.1.18

## 4.5.2

### Patch Changes

- [#130](https://github.com/swapkit/sdk/pull/130) [`80dd152`](https://github.com/swapkit/sdk/commit/80dd1525a812573e6bb4d2218ea3a7b3e5e9eef6) Thanks [@mfaizan1](https://github.com/mfaizan1)! - fix SUI Ledger derivation path regex to capture dynamic indices

- Updated dependencies []:
  - @swapkit-dev/helpers@4.10.6
  - @swapkit-dev/toolboxes@4.10.2
  - @swapkit-dev/wallet-core@4.1.17

## 4.5.1

### Patch Changes

- Updated dependencies [[`6346a4a`](https://github.com/swapkit/sdk/commit/6346a4a3c5cdde95f282b841d80d79c8eece47a8)]:
  - @swapkit-dev/helpers@4.10.5
  - @swapkit-dev/toolboxes@4.10.1
  - @swapkit-dev/wallet-core@4.1.16

## 4.5.0

### Minor Changes

- [#120](https://github.com/swapkit/sdk/pull/120) [`0fd10ee`](https://github.com/swapkit/sdk/commit/0fd10eedd1c39324d4559c3e44f94ab1d55e644a) Thanks [@towanTG](https://github.com/towanTG)! - feat(utxo): replace bitcoinjs-lib with scure-btc-signer for all UTXO chains

  Introduces @swapkit-dev/utxo-signer as a standalone signing package built on @noble/hashes and @scure/btc-signer. Refactors UTXO toolbox with HD wallet derivation, RBF (replace-by-fee) support, Zcash PCZT transaction builder, improved fee estimation, and batch UTXO fetching for Dogecoin. Hardware wallets (Ledger, Trezor, KeepKey) and keystore wallet updated to use the new signer.

### Patch Changes

- Updated dependencies [[`0fd10ee`](https://github.com/swapkit/sdk/commit/0fd10eedd1c39324d4559c3e44f94ab1d55e644a)]:
  - @swapkit-dev/utxo-signer@2.1.0
  - @swapkit-dev/toolboxes@4.10.0
  - @swapkit-dev/helpers@4.10.4
  - @swapkit-dev/wallet-core@4.1.15

## 4.4.19

### Patch Changes

- Updated dependencies [[`365fd35`](https://github.com/swapkit/sdk/commit/365fd35f35e9ad171509ead07c234244187e0a1c)]:
  - @swapkit-dev/toolboxes@4.9.7
  - @swapkit-dev/helpers@4.10.3

## 4.4.18

### Patch Changes

- [#112](https://github.com/swapkit/sdk/pull/112) [`861ab82`](https://github.com/swapkit/sdk/commit/861ab8293b8ec9ab486ff3a9fec09dbaa89d3bae) Thanks [@towanTG](https://github.com/towanTG)! - Bump all @ledgerhq/\* packages to latest versions

## 4.4.17

### Patch Changes

- Updated dependencies [[`cb3f8b4`](https://github.com/swapkit/sdk/commit/cb3f8b426eda4e65513b0d1fbfc263dff961a30d)]:
  - @swapkit-dev/helpers@4.10.3
  - @swapkit-dev/toolboxes@4.9.6
  - @swapkit-dev/wallet-core@4.1.14

## 4.4.16

### Patch Changes

- [#89](https://github.com/swapkit/sdk/pull/89) [`36f0c95`](https://github.com/swapkit/sdk/commit/36f0c9535bec4d608a853d5a00f178b4f4cc09f4) Thanks [@mfaizan1](https://github.com/mfaizan1)! - add sui support for ledger

- Updated dependencies [[`36f0c95`](https://github.com/swapkit/sdk/commit/36f0c9535bec4d608a853d5a00f178b4f4cc09f4), [`3fbec61`](https://github.com/swapkit/sdk/commit/3fbec61cf9b4a5a6b8604c6c3b94d15a3e9de0d7)]:
  - @swapkit-dev/toolboxes@4.9.5
  - @swapkit-dev/helpers@4.10.2
  - @swapkit-dev/wallet-core@4.1.13

## 4.4.15

### Patch Changes

- Updated dependencies [[`d49a4f2`](https://github.com/swapkit/sdk/commit/d49a4f21cd8929212161321f3ed9956dceb8d7c1)]:
  - @swapkit-dev/helpers@4.10.1
  - @swapkit-dev/toolboxes@4.9.4
  - @swapkit-dev/wallet-core@4.1.12

## 4.4.14

### Patch Changes

- [#94](https://github.com/swapkit/sdk/pull/94) [`39e2cff`](https://github.com/swapkit/sdk/commit/39e2cff71fd205e4840545b1f3e394ec6933b33e) Thanks [@0xepicode](https://github.com/0xepicode)! - fix: add missing Berachain and Monad chains to getLedgerAddress

- Updated dependencies [[`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`2a3f741`](https://github.com/swapkit/sdk/commit/2a3f74120c83724dc61360ac3bcae848683218c1), [`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`6b26d26`](https://github.com/swapkit/sdk/commit/6b26d26ab61fa4a05021bae1055fbefca14516f2), [`f041b69`](https://github.com/swapkit/sdk/commit/f041b69431a9c891780c931e591b8691a2a85daa)]:
  - @swapkit-dev/helpers@4.10.0
  - @swapkit-dev/toolboxes@4.9.3
  - @swapkit-dev/wallet-core@4.1.11

## 4.4.13

### Patch Changes

- Updated dependencies [[`61296c8`](https://github.com/swapkit/sdk/commit/61296c81f33981c96bfba590c98298ee5629a06f)]:
  - @swapkit-dev/helpers@4.9.5
  - @swapkit-dev/toolboxes@4.9.2
  - @swapkit-dev/wallet-core@4.1.10

## 4.4.12

### Patch Changes

- Updated dependencies [[`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`01cfad6`](https://github.com/swapkit/sdk/commit/01cfad601398e39fb852f97f4fa6dbf6309bb680), [`bdd6a23`](https://github.com/swapkit/sdk/commit/bdd6a237c41cb6a14465b04c9acbc3fbe2899be4)]:
  - @swapkit-dev/helpers@4.9.4
  - @swapkit-dev/toolboxes@4.9.1
  - @swapkit-dev/wallet-core@4.1.9

## 4.4.11

### Patch Changes

- Updated dependencies [[`8e2587a`](https://github.com/swapkit/sdk/commit/8e2587a0bfcd41a1023fadb821903a4961d0aeef), [`1640cd7`](https://github.com/swapkit/sdk/commit/1640cd7ba5ff3397d278ce6a08f84ee98cfd356f), [`123f2d6`](https://github.com/swapkit/sdk/commit/123f2d6454e8023d28d0d878f95c876ca5738d10)]:
  - @swapkit-dev/toolboxes@4.9.0
  - @swapkit-dev/helpers@4.9.3
  - @swapkit-dev/wallet-core@4.1.8

## 4.4.10

### Patch Changes

- [#61](https://github.com/swapkit/sdk/pull/61) [`4d1ea1d`](https://github.com/swapkit/sdk/commit/4d1ea1da6528da59861d5e1f7de51cad41a1f0cc) Thanks [@0xepicode](https://github.com/0xepicode)! - Update Bera and Gnosis supported wallets

- Updated dependencies []:
  - @swapkit-dev/helpers@4.9.2
  - @swapkit-dev/toolboxes@4.8.1
  - @swapkit-dev/wallet-core@4.1.7

## 4.4.9

### Patch Changes

- Updated dependencies [[`8d9fd7d`](https://github.com/swapkit/sdk/commit/8d9fd7d56dbfe57638204060d029680452e08c39)]:
  - @swapkit-dev/toolboxes@4.8.0
  - @swapkit-dev/helpers@4.9.1
  - @swapkit-dev/wallet-core@4.1.6

## 4.4.8

### Patch Changes

- Updated dependencies [[`08d41d2`](https://github.com/swapkit/sdk/commit/08d41d2476c56a6f81f5ea83902e6c497278c995)]:
  - @swapkit-dev/helpers@4.9.0
  - @swapkit-dev/toolboxes@4.7.0
  - @swapkit-dev/wallet-core@4.1.5

## 4.4.7

### Patch Changes

- Updated dependencies [[`e8b5bd5`](https://github.com/swapkit/sdk/commit/e8b5bd5e2cb9709265a488b2a0201077342c89b4)]:
  - @swapkit-dev/toolboxes@4.6.7
  - @swapkit-dev/helpers@4.8.4

## 4.4.6

### Patch Changes

- Updated dependencies [[`f220ae3`](https://github.com/swapkit/sdk/commit/f220ae38a32408093cebddc10b68a40bd088a64e)]:
  - @swapkit-dev/toolboxes@4.6.6
  - @swapkit-dev/helpers@4.8.4

## 4.4.5

### Patch Changes

- Updated dependencies [[`71d84ca`](https://github.com/swapkit/sdk/commit/71d84ca4c243cbce6617cfdea7ea2f0feb696fd7)]:
  - @swapkit-dev/toolboxes@4.6.5
  - @swapkit-dev/helpers@4.8.4

## 4.4.4

### Patch Changes

- Updated dependencies [[`c11cd18`](https://github.com/swapkit/sdk/commit/c11cd18052ca4e2f8c8fe0d678378e8d880073cd), [`fd43ab5`](https://github.com/swapkit/sdk/commit/fd43ab57e16d4ebac6960afc507678d427edf278), [`5d34cc2`](https://github.com/swapkit/sdk/commit/5d34cc2feb111517058a355d5215c66658469df6)]:
  - @swapkit-dev/helpers@4.8.4
  - @swapkit-dev/toolboxes@4.6.4
  - @swapkit-dev/wallet-core@4.1.4

## 4.4.3

### Patch Changes

- Updated dependencies [[`34c9a02`](https://github.com/swapkit/sdk/commit/34c9a024716424e6b1ad0afe1d13097aca8aaca3), [`c79c65a`](https://github.com/swapkit/sdk/commit/c79c65ab5aabde6219e017501e7b1e3238ea316c), [`63c9069`](https://github.com/swapkit/sdk/commit/63c9069c76004e08beb42d289ed6d046c79e4e7f)]:
  - @swapkit-dev/toolboxes@4.6.3
  - @swapkit-dev/helpers@4.8.3
  - @swapkit-dev/wallet-core@4.1.3

## 4.4.2

### Patch Changes

- Updated dependencies [[`38b55e7`](https://github.com/swapkit/sdk/commit/38b55e7e1455149f932a575cac4837d2b0a144db)]:
  - @swapkit-dev/toolboxes@4.6.2
  - @swapkit-dev/helpers@4.8.2
  - @swapkit-dev/wallet-core@4.1.2

## 4.4.1

### Patch Changes

- [`50c49f8`](https://github.com/swapkit/sdk/commit/50c49f88c22c149fede95b109bab1b3ea0b300c4) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Bump

- Updated dependencies [[`49f58fb`](https://github.com/swapkit/sdk/commit/49f58fb78fd08c82bccae0d49d6f9eb9e9e04b2a), [`50c49f8`](https://github.com/swapkit/sdk/commit/50c49f88c22c149fede95b109bab1b3ea0b300c4)]:
  - @swapkit-dev/toolboxes@4.6.1
  - @swapkit-dev/helpers@4.8.1
  - @swapkit-dev/wallet-core@4.1.1

## 4.4.0

### Minor Changes

- [`a4402e9`](https://github.com/swapkit/sdk/commit/a4402e91de5d634da24aa0c752f5e473132a4c71) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Removes async toolboxes and adapts code for it

- [#19](https://github.com/swapkit/sdk/pull/19) [`941d648`](https://github.com/swapkit/sdk/commit/941d648516ce8aca2c5e21827a27f75b34163cee) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add sync resolving for toolboxes and server sync methods

### Patch Changes

- Updated dependencies [[`a4402e9`](https://github.com/swapkit/sdk/commit/a4402e91de5d634da24aa0c752f5e473132a4c71), [`941d648`](https://github.com/swapkit/sdk/commit/941d648516ce8aca2c5e21827a27f75b34163cee)]:
  - @swapkit-dev/helpers@4.8.0
  - @swapkit-dev/toolboxes@4.6.0
  - @swapkit-dev/wallet-core@4.1.0

## 4.3.3

### Patch Changes

- [#24](https://github.com/swapkit/sdk/pull/24) [`81936df`](https://github.com/swapkit/sdk/commit/81936df75586c2686ffd4b7b228f47b7461fa8d9) Thanks [@towanTG](https://github.com/towanTG)! - Validates Tron address before fetching balance

- Updated dependencies [[`148cd88`](https://github.com/swapkit/sdk/commit/148cd88c64ad573514454334e392bd7c65bb62e2), [`81936df`](https://github.com/swapkit/sdk/commit/81936df75586c2686ffd4b7b228f47b7461fa8d9)]:
  - @swapkit-dev/toolboxes@4.5.3
  - @swapkit-dev/wallet-core@4.0.57

## 4.3.2

### Patch Changes

- [`799ccc8`](https://github.com/swapkit/sdk/commit/799ccc82896823a3233a48f97745b979622d5076) Thanks [@github-actions[bot]](https://github.com/github-actions%5Bbot%5D)! - Manual update to fix release

- Updated dependencies [[`799ccc8`](https://github.com/swapkit/sdk/commit/799ccc82896823a3233a48f97745b979622d5076)]:
  - @swapkit-dev/helpers@4.7.2
  - @swapkit-dev/toolboxes@4.5.2
  - @swapkit-dev/wallet-core@4.0.56

## 4.3.1

### Patch Changes

- [`4d60682`](https://github.com/swapkit/sdk/commit/4d606827eda5a8e1842cad9bcf1c88ff0d6f5517) Thanks [@towanTG](https://github.com/towanTG)! - Releases latest changes from public repo - enables monad for some wallets, fixes sui tokens tx building and fixes vultisig

- Updated dependencies [[`4d60682`](https://github.com/swapkit/sdk/commit/4d606827eda5a8e1842cad9bcf1c88ff0d6f5517), [`f6d9e39`](https://github.com/swapkit/sdk/commit/f6d9e390a3dc47d777c934d891626c2e8e97e45b)]:
  - @swapkit-dev/helpers@4.6.0
  - @swapkit-dev/toolboxes@4.5.0
  - @swapkit-dev/wallet-core@4.0.55

## 4.3.0

### Minor Changes

- [#2](https://github.com/swapkit/sdk/pull/2) [`52014f5`](https://github.com/swapkit/sdk/commit/52014f5033b228e07214d0400827a9fd43611e4d) Thanks [@ice-chillios](https://github.com/ice-chillios)! - Add sync validateChainAddress function for server usage

### Patch Changes

- Updated dependencies [[`52014f5`](https://github.com/swapkit/sdk/commit/52014f5033b228e07214d0400827a9fd43611e4d)]:
  - @swapkit-dev/toolboxes@4.4.0
