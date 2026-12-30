import type Transport from "@ledgerhq/hw-transport";
import { hex } from "@scure/base";
import {
  AssetValue,
  Chain,
  type DerivationPathArray,
  derivationPathToString,
  FeeOption,
  filterSupportedChains,
  type GenericTransferParams,
  getUTXOScriptTypeForPath,
  NetworkDerivationPath,
  SwapKitError,
  type UTXOChain,
  UTXOScriptType,
  WalletOption,
} from "@swapkit/helpers";
import type { TONTransactionInput } from "@swapkit/toolboxes/ton";
import {
  addInputsAndOutputs,
  assertDerivationIndex,
  compileMemo,
  createHDWalletHelpers,
  getNetworkForChain,
  getScriptTypeForAddress,
  getUTXOAccountIndexFromPath,
  getUTXOAccountPath,
  getUTXOAddressPath,
  getUtxoApi,
  isSingleKeyBIP137Address,
  type UTXOBuildTxParams,
  type UTXOForMultiAddressTransfer,
  type UTXOTransferParams,
  type UTXOType,
  verifyBitcoinSignedMessage,
} from "@swapkit/toolboxes/utxo";
import type { Transaction, ZcashTransaction } from "@swapkit/utxo-signer";
import { createWallet, getWalletSupportedChains, type HardwareExtendedPublicKeyInfo } from "@swapkit/wallet-core";
import { match, P } from "ts-pattern";
import {
  assertSignedZcashTransaction,
  type LedgerZcashTransaction,
  PREVIOUS_TRANSACTION_MESSAGE,
  toLedgerZcashTransaction,
} from "./clients/zcash-transaction";
import {
  getLedgerAddress,
  getLedgerClient,
  type LedgerDeviceActionStateHandler,
  type LedgerDMKSession,
} from "./helpers";
import { withScriptTypeHeader } from "./helpers/messageSignature";
import { createCachedRawTxResolver } from "./helpers/rawTx";

type BitcoinLedgerClient = ReturnType<typeof import("./clients/bitcoin")["BitcoinLedger"]>;
type LegacyUTXOLedgerClient = ReturnType<typeof import("./clients/utxo")["BitcoinCashLedger"]>;
type ZcashLedgerClient = ReturnType<typeof import("./clients/zcash")["ZcashLedger"]>;
type UTXOLedgerClient = BitcoinLedgerClient | LegacyUTXOLedgerClient | ZcashLedgerClient;

/**
 * Options passed to `connectLedger` at call time.
 *
 * When `dmkSession` is omitted, the default browser WebHID flow discovers a
 * device and reuses one session across chains. Lazy-loaded apps can call
 * `preloadLedgerDMK` before the user gesture that starts connection.
 */
export interface ConnectLedgerOptions {
  address?: string;
  /** Caller-owned DMK session used by every supported chain. */
  dmkSession?: LedgerDMKSession;
  /** Receives DMK progress and device-interaction states. */
  onDeviceActionState?: LedgerDeviceActionStateHandler;
  /** Ledger-provided token required for Transaction Checks. */
  originToken?: string;
  /** @deprecated Temporary non-EVM fallback. Cannot be combined with `dmkSession`. */
  transport?: Transport;
}

interface WalletMethodsParams<C extends Chain = Chain> extends ConnectLedgerOptions {
  chain: C;
  derivationPath?: DerivationPathArray;
}

interface LedgerAccountXpubParams {
  chain: LedgerUTXOChain;
  path: string;
  signer: UTXOLedgerClient;
  xpubVersion: number;
}

interface SignLedgerTransactionParams {
  inputUtxos?: UTXOType[];
  transaction: Transaction | LedgerZcashTransaction;
}

const LEDGER_SUPPORTED_CHAINS_CONFIG = [
  Chain.Arbitrum,
  Chain.Arc,
  Chain.Aurora,
  Chain.Avalanche,
  Chain.Base,
  Chain.Berachain,
  Chain.BinanceSmartChain,
  Chain.Bitcoin,
  Chain.BitcoinCash,
  Chain.Cardano,
  Chain.Cosmos,
  Chain.Dash,
  Chain.Dogecoin,
  Chain.Ethereum,
  Chain.Gnosis,
  Chain.Litecoin,
  Chain.Monad,
  Chain.Near,
  Chain.Optimism,
  Chain.Polygon,
  Chain.Ripple,
  Chain.Robinhood,
  Chain.Stellar,
  Chain.Sui,
  Chain.THORChain,
  Chain.Ton,
  Chain.XLayer,
  Chain.Tron,
  Chain.Zcash,
] as const;

type LedgerSupportedChain = (typeof LEDGER_SUPPORTED_CHAINS_CONFIG)[number];

const LEDGER_UTXO_CHAINS = [
  Chain.BitcoinCash,
  Chain.Bitcoin,
  Chain.Dash,
  Chain.Dogecoin,
  Chain.Litecoin,
  Chain.Zcash,
] as const satisfies readonly UTXOChain[];

type LedgerUTXOChain = (typeof LEDGER_UTXO_CHAINS)[number];

function isLedgerUTXOChain(chain: Chain): chain is LedgerUTXOChain {
  return (LEDGER_UTXO_CHAINS as readonly Chain[]).includes(chain);
}

const LEDGER_EVM_CHAINS = [
  Chain.Ethereum,
  Chain.Avalanche,
  Chain.Arbitrum,
  Chain.Arc,
  Chain.Berachain,
  Chain.Optimism,
  Chain.Polygon,
  Chain.BinanceSmartChain,
  Chain.Base,
  Chain.Aurora,
  Chain.Gnosis,
  Chain.Monad,
  Chain.Robinhood,
  Chain.XLayer,
] as const satisfies readonly LedgerSupportedChain[];

type LedgerEVMChain = (typeof LEDGER_EVM_CHAINS)[number];

function isLedgerSupportedChain(chain: Chain): chain is LedgerSupportedChain {
  return LEDGER_SUPPORTED_CHAINS_CONFIG.includes(chain as LedgerSupportedChain);
}

export const ledgerWallet = createWallet({
  connect: ({ addChain, supportedChains, walletType }) =>
    async function connectLedger(
      chains: Chain[],
      derivationPath?: DerivationPathArray,
      { address, dmkSession, onDeviceActionState, originToken, transport }: ConnectLedgerOptions = {},
    ) {
      const [chain] = filterSupportedChains({ chains, supportedChains, walletType });

      if (!chain) return false;

      const resolvedPath = derivationPath ?? (NetworkDerivationPath[chain] as DerivationPathArray | undefined);
      const walletMethods = await getWalletMethods({
        address,
        chain,
        derivationPath: resolvedPath,
        dmkSession,
        onDeviceActionState,
        originToken,
        transport,
      });

      addChain({ ...walletMethods, chain, walletType: WalletOption.LEDGER });

      return true;
    },
  getExtendedPublicKey: getLedgerExtendedPublicKey,
  name: "connectLedger",
  signingSupport: {
    ...Object.fromEntries(LEDGER_EVM_CHAINS.map((chain) => [chain, { direct: true, typedData: true }])),
    [Chain.Bitcoin]: { direct: true, message: true },
    [Chain.BitcoinCash]: { direct: true, message: true },
    [Chain.Cardano]: { direct: true },
    [Chain.Cosmos]: { direct: true },
    [Chain.Dash]: { direct: true, message: true },
    [Chain.Dogecoin]: { direct: true, message: true },
    [Chain.Litecoin]: { direct: true, message: true },
    [Chain.Near]: { direct: true },
    [Chain.Ripple]: { direct: true },
    [Chain.Stellar]: { direct: true },
    [Chain.Sui]: { direct: true },
    [Chain.THORChain]: { direct: true },
    [Chain.Ton]: { direct: true },
    [Chain.Tron]: { direct: true, message: true },
    [Chain.Zcash]: { direct: true },
  },
  supportedChains: [...LEDGER_SUPPORTED_CHAINS_CONFIG],
  walletType: WalletOption.LEDGER,
});

export const LEDGER_SUPPORTED_CHAINS = getWalletSupportedChains(ledgerWallet);

function getLedgerAccountXpub({ chain, path, signer, xpubVersion }: LedgerAccountXpubParams) {
  const ledgerPath = match(chain)
    .with(Chain.Bitcoin, Chain.Litecoin, () => path)
    .with(Chain.BitcoinCash, Chain.Dash, Chain.Dogecoin, Chain.Zcash, () => path.replace(/^m\//, ""))
    .exhaustive();

  return match(chain)
    .with(Chain.Bitcoin, () => (signer as BitcoinLedgerClient).getExtendedPublicKey({ path: ledgerPath }))
    .with(Chain.Zcash, () => (signer as ZcashLedgerClient).getExtendedPublicKey({ path: ledgerPath, xpubVersion }))
    .with(Chain.BitcoinCash, Chain.Dash, Chain.Dogecoin, Chain.Litecoin, () =>
      (signer as LegacyUTXOLedgerClient).getExtendedPublicKey(ledgerPath, xpubVersion),
    )
    .exhaustive();
}

// Txids are looked up in display order, the order the UTXO API names transactions by. utxo-signer below 3.2
// parsed raw transactions with wire-order txids, so the reversed order is tried as a fallback. A txid and its
// byte reversal cannot both name real transactions, so the fallback cannot fetch an unrelated one.
function resolveZcashInputUtxos(transaction: ZcashTransaction): Promise<UTXOType[]> {
  const zcashApi = getUtxoApi(Chain.Zcash);
  const getRawTx = createCachedRawTxResolver((txid) =>
    zcashApi.getRawTx(txid).catch((error: unknown) => {
      throw new SwapKitError(
        { errorKey: "wallet_ledger_invalid_params", info: { message: PREVIOUS_TRANSACTION_MESSAGE, txid } },
        error,
      );
    }),
  );

  return Promise.all(
    Array.from({ length: transaction.inputsLength }, async (_, inputIndex) => {
      const input = transaction.getInput(inputIndex);
      const txid = hex.encode(input.txid);
      const reversedTxid = hex.encode(input.txid.slice().reverse());
      const directTxHex = await getRawTx(txid);
      const [hash, txHex] = directTxHex ? [txid, directTxHex] : [reversedTxid, await getRawTx(reversedTxid)];
      if (!txHex) {
        throw new SwapKitError({
          errorKey: "wallet_ledger_invalid_params",
          info: {
            inputIndex,
            message: PREVIOUS_TRANSACTION_MESSAGE,
            outputIndex: input.index,
            reason: "Unable to resolve previous transaction hex for Ledger signing in either txid byte order",
            reversedTxid,
            txid,
          },
        });
      }

      // The Zcash client takes amounts from the device's trusted inputs; fromBytes leaves input values at zero.
      return { hash, index: input.index, txHex, value: Number(input.value) };
    }),
  );
}

export async function getLedgerExtendedPublicKey(
  chain: Chain,
  derivationPath?: DerivationPathArray,
  {
    accountIndex,
    dmkSession,
    onDeviceActionState,
    transport,
  }: {
    accountIndex?: number;
    dmkSession?: LedgerDMKSession;
    onDeviceActionState?: LedgerDeviceActionStateHandler;
    transport?: Transport;
  } = {},
): Promise<HardwareExtendedPublicKeyInfo | undefined> {
  if (!isLedgerUTXOChain(chain)) {
    throw new SwapKitError("wallet_chain_not_supported", { chain, wallet: WalletOption.LEDGER });
  }

  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  if (!signer.getExtendedPublicKey) return undefined;

  const accountPath = getUTXOAccountPath({ accountIndex, chain, derivationPath });
  const path = derivationPathToString(accountPath);
  const xpubVersion = getNetworkForChain(chain).bip32.public;
  try {
    const xpub = await getLedgerAccountXpub({ chain, path, signer, xpubVersion });
    return { accountIndex: getUTXOAccountIndexFromPath(accountPath), path, xpub };
  } finally {
    await (signer as { disconnect?: () => Promise<void> }).disconnect?.();
  }
}

function withVerifiedSignature({
  address,
  chain,
  sign,
  verify,
}: {
  address: string;
  chain: Chain;
  sign: (message: string) => Promise<string>;
  verify: (params: { address: string; message: string; signature: string }) => boolean;
}) {
  return async (message: string) => {
    const signature = await sign(message);
    if (!verify({ address, message, signature })) {
      throw new SwapKitError({ errorKey: "wallet_ledger_invalid_signature", info: { address, chain } });
    }
    return signature;
  };
}

async function getUTXOWalletMethods({
  address: providedAddress,
  chain,
  dmkSession,
  derivationPath,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<LedgerUTXOChain>) {
  const { getUtxoToolbox } = await import("@swapkit/toolboxes/utxo");
  const utxoChain = chain;

  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });

  const address = providedAddress ?? (await getLedgerAddress({ chain, ledgerClient: signer }));
  // On Bitcoin the account's path states its encoding (BIP44/49/84/86). The other apps sign for the address format
  // the client derives (an 86' Litecoin account is ltc1q), so they, like a custom purpose, follow the address form.
  const scriptType =
    (chain === Chain.Bitcoin ? getUTXOScriptTypeForPath(derivationPath) : undefined) ??
    getScriptTypeForAddress(address, utxoChain);

  const { publicKey, signDeviceMessage, signLedgerTransaction, toolboxSigner } = await match(chain)
    .with(Chain.Bitcoin, async () => {
      const bitcoinSigner = signer as BitcoinLedgerClient;
      // Nested SegWit and taproot inputs need the key behind them (redeemScript, tapInternalKey).
      const needsPublicKey = scriptType === UTXOScriptType.P2SH_P2WPKH || scriptType === UTXOScriptType.P2TR;
      const publicKey = needsPublicKey ? await bitcoinSigner.getPublicKey() : undefined;
      return {
        publicKey,
        signDeviceMessage: bitcoinSigner.signMessage,
        signLedgerTransaction: ({ inputUtxos, transaction }: SignLedgerTransactionParams) =>
          bitcoinSigner.signTransactionHex({ inputUtxos, tx: transaction as Transaction }),
        toolboxSigner: {
          getAddress: bitcoinSigner.getAddress,
          publicKey,
          signTransaction: bitcoinSigner.signTransaction,
        },
      };
    })
    .with(Chain.BitcoinCash, Chain.Dogecoin, Chain.Dash, Chain.Litecoin, async () => {
      const { createLegacyPsbtSigner, signLegacyPsbtTransaction } = await import("./clients/utxo-legacy-adapter");
      const legacySigner = signer as LegacyUTXOLedgerClient;
      return {
        publicKey: undefined,
        signDeviceMessage: legacySigner.signMessage,
        signLedgerTransaction: ({ inputUtxos, transaction }: SignLedgerTransactionParams) =>
          signLegacyPsbtTransaction({
            chain: utxoChain,
            inputUtxos,
            legacyClient: legacySigner,
            tx: transaction as Transaction,
          }),
        toolboxSigner: createLegacyPsbtSigner({ address, chain: utxoChain, legacyClient: legacySigner }),
      };
    })
    .with(Chain.Zcash, () => {
      const zcashSigner = signer as ZcashLedgerClient;
      return {
        publicKey: undefined,
        signDeviceMessage: undefined,
        signLedgerTransaction: async ({ inputUtxos, transaction }: SignLedgerTransactionParams) => {
          const tx = await toLedgerZcashTransaction({ address, transaction: transaction as LedgerZcashTransaction });
          const resolvedInputUtxos = inputUtxos ?? (await resolveZcashInputUtxos(tx));
          const { signedHex, spentOutputs } = await zcashSigner.signTransaction({ inputUtxos: resolvedInputUtxos, tx });
          await assertSignedZcashTransaction({ address, signedHex, spentOutputs, tx });
          return signedHex;
        },
        toolboxSigner: undefined,
      };
    })
    .exhaustive();

  const toolbox = toolboxSigner
    ? await getUtxoToolbox(utxoChain, { scriptType, signer: toolboxSigner })
    : getUtxoToolbox(utxoChain, { scriptType });
  const signAndBroadcastTransaction = async (transaction: Transaction | LedgerZcashTransaction) =>
    toolbox.broadcastTx(await signLedgerTransaction({ transaction }));

  const signMessage =
    signDeviceMessage && isSingleKeyBIP137Address(address, utxoChain)
      ? withVerifiedSignature({
          address,
          chain,
          sign: async (message) => withScriptTypeHeader(await signDeviceMessage(message), scriptType),
          verify: (params) => verifyBitcoinSignedMessage({ ...params, chain: utxoChain }),
        })
      : undefined;

  // The toolbox's transfer parameters plus a public key override; the sender is always the Ledger account.
  const transfer = async (params: UTXOTransferParams & Pick<UTXOBuildTxParams, "enableRBF" | "publicKey">) => {
    const feeRate = params.feeRate || (await toolbox.getFeeRates())[params.feeOptionKey || FeeOption.Fast];

    const { tx, inputs } = await toolbox.createTransaction({
      ...params,
      feeRate,
      fetchTxHex: true,
      publicKey: params.publicKey ?? publicKey,
      sender: address,
    });

    const txHex = await signLedgerTransaction({ inputUtxos: inputs, transaction: tx });
    const txHash = await toolbox.broadcastTx(txHex);

    return txHash;
  };

  async function getExtendedPublicKeyInfo({ accountIndex }: { accountIndex?: number } = {}) {
    if (!signer.getExtendedPublicKey) return undefined;

    const accountPath = getUTXOAccountPath({ accountIndex, chain: utxoChain, derivationPath });
    const path = derivationPathToString(accountPath);
    const xpubVersion = getNetworkForChain(utxoChain).bip32.public;
    const xpub = await getLedgerAccountXpub({ chain, path, signer, xpubVersion });

    return { accountIndex: getUTXOAccountIndexFromPath(accountPath), path, xpub };
  }

  function getExtendedPublicKey(params: { accountIndex?: number } = {}) {
    return getExtendedPublicKeyInfo(params);
  }

  async function deriveAddressAtIndex({
    accountIndex,
    index,
    change = false,
  }: {
    accountIndex?: number;
    index: number;
    change?: boolean;
  }) {
    try {
      const fullPath = getUTXOAddressPath({ accountIndex, chain: utxoChain, change, derivationPath, index });

      const indexedSigner = await getLedgerClient({
        chain: utxoChain,
        derivationPath: fullPath,
        dmkSession,
        onDeviceActionState,
        transport,
      });
      const derivedAddress = await getLedgerAddress({ chain: utxoChain, ledgerClient: indexedSigner });

      return {
        accountIndex: getUTXOAccountIndexFromPath(fullPath),
        address: derivedAddress,
        change,
        index,
        path: derivationPathToString(fullPath),
        pubkey: "",
      };
    } catch {
      return undefined;
    }
  }

  async function deriveAddresses({
    accountIndex,
    count,
    startIndex = 0,
    change = false,
  }: {
    accountIndex?: number;
    count: number;
    startIndex?: number;
    change?: boolean;
  }) {
    assertDerivationIndex("count", count);
    assertDerivationIndex("startIndex", startIndex);

    const addresses = await Promise.all(
      Array.from({ length: count }, (_, i) => deriveAddressAtIndex({ accountIndex, change, index: startIndex + i })),
    );

    return addresses.filter((address) => !!address);
  }

  const hdHelpers = createHDWalletHelpers({
    chain: utxoChain,
    deriveAddress: deriveAddressAtIndex,
    getBalance: toolbox.getBalance,
    getUtxos: (addr: string) => getUtxoApi(utxoChain).getUtxos({ address: addr, fetchTxHex: true }),
  });

  async function transferFromMultipleAddresses({
    utxos,
    recipient,
    assetValue,
    memo,
    feeRate,
    feeOptionKey,
    changeAddress,
  }: {
    utxos: UTXOForMultiAddressTransfer[];
    recipient: string;
    assetValue: AssetValue;
    memo?: string;
    feeRate?: number;
    feeOptionKey?: FeeOption;
    changeAddress?: string;
  }) {
    if (chain === Chain.Zcash) {
      throw new SwapKitError("wallet_ledger_method_not_supported", {
        method: "transferFromMultipleAddresses",
        wallet: WalletOption.LEDGER,
      });
    }

    if (!utxos.length) {
      throw new SwapKitError("wallet_ledger_invalid_params", {
        message: "No UTXOs provided for multi-address transfer",
      });
    }

    const txFeeRate = feeRate || (await toolbox.getFeeRates())[feeOptionKey || FeeOption.Fast];
    const memoScript = memo ? compileMemo(memo) : null;

    const targetOutputs: Array<{ address: string; value: number } | { script: Uint8Array; value: number }> = [
      { address: recipient, value: assetValue.getBaseValue("number") },
    ];
    if (memoScript) {
      targetOutputs.push({ script: memoScript, value: 0 });
    }

    const basicUtxos = utxos.map(({ hash, index, value, txHex, witnessUtxo }) => ({
      hash,
      index,
      txHex,
      value,
      witnessUtxo,
    }));

    const { inputs: selectedInputs, outputs } = toolbox.accumulative({
      chain: utxoChain,
      feeRate: txFeeRate,
      inputs: basicUtxos,
      outputs: targetOutputs,
    });

    if (!(selectedInputs && outputs)) {
      throw new SwapKitError("wallet_ledger_connection_error", {
        message: "Insufficient balance for multi-address transfer",
      });
    }

    const { Transaction } = await import("@swapkit/utxo-signer");
    const tx = new Transaction({ allowLegacyWitnessUtxo: true, allowUnknownOutputs: !!memoScript, version: 1 });
    const senderAddress = changeAddress || utxos[0]?.address || recipient;

    addInputsAndOutputs({
      chain: utxoChain,
      compiledMemo: memoScript,
      inputs: selectedInputs,
      outputs,
      sender: senderAddress,
      tx,
    });

    const inputDerivationPaths = selectedInputs.map((input: { hash: string; index: number }) => {
      const utxoInfo = utxos.find((u) => u.hash === input.hash && u.index === input.index);
      const fullPath = getUTXOAddressPath({
        chain: utxoChain,
        change: utxoInfo?.isChange ?? false,
        derivationPath,
        index: utxoInfo?.derivationIndex ?? 0,
      });
      return derivationPathToString(fullPath);
    });

    if (!signer.signTransactionWithMultiplePaths) {
      throw new SwapKitError("wallet_ledger_method_not_supported", { method: "signTransactionWithMultiplePaths" });
    }

    const txHex = await match(chain)
      .with(Chain.Bitcoin, () =>
        (signer as BitcoinLedgerClient).signTransactionWithMultiplePaths({
          derivationPaths: inputDerivationPaths,
          inputUtxos: selectedInputs,
          tx,
        }),
      )
      .with(Chain.BitcoinCash, Chain.Dash, Chain.Dogecoin, Chain.Litecoin, () =>
        (signer as LegacyUTXOLedgerClient).signTransactionWithMultiplePaths(tx, selectedInputs, inputDerivationPaths),
      )
      .exhaustive();
    return toolbox.broadcastTx(txHex);
  }

  return {
    ...toolbox,
    ...hdHelpers,
    address,
    deriveAddressAtIndex,
    deriveAddresses,
    getExtendedPublicKey,
    getExtendedPublicKeyInfo,
    signAndBroadcastTransaction,
    signing: { message: !!signMessage },
    signMessage,
    transfer,
    transferFromMultipleAddresses,
  };
}

async function getEVMWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  originToken,
  transport,
}: WalletMethodsParams<LedgerEVMChain>) {
  const signer = await getLedgerClient({
    chain,
    derivationPath,
    dmkSession,
    onDeviceActionState,
    originToken,
    transport,
  });
  const { getEvmToolboxAsync } = await import("@swapkit/toolboxes/evm");
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  const toolbox = await getEvmToolboxAsync(chain, { signer });

  return { ...toolbox, address };
}

async function getCosmosWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Cosmos>) {
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const { getCosmosToolbox } = await import("@swapkit/toolboxes/cosmos");
  const toolbox = getCosmosToolbox(chain, { signer });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });

  return { ...toolbox, address };
}

async function getTHORChainWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.THORChain>) {
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const { getCosmosToolbox } = await import("@swapkit/toolboxes/cosmos");
  const toolbox = getCosmosToolbox(chain, { signer });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  const { sign: signMessage } = signer;

  return { ...toolbox, address, signMessage };
}

async function getNearWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Near>) {
  const { getNearToolbox } = await import("@swapkit/toolboxes/near");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const accountId = await signer.getAddress();
  const toolbox = getNearToolbox({ signer });

  return { ...toolbox, address: accountId };
}

async function getCardanoWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Cardano>) {
  const { getCardanoToolbox } = await import("@swapkit/toolboxes/cardano");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = signer.getAddress();
  const toolbox = getCardanoToolbox({ signer });

  return { ...toolbox, address };
}

async function getRippleWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Ripple>) {
  const { getRippleToolbox } = await import("@swapkit/toolboxes/ripple");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = signer.getAddress();
  const toolbox = getRippleToolbox({ signer });

  return { ...toolbox, address };
}

async function getStellarWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Stellar>) {
  const { getStellarToolbox } = await import("@swapkit/toolboxes/stellar");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  const toolbox = getStellarToolbox({ signer });

  return { ...toolbox, address };
}

async function getTronWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Tron>) {
  const { getTronToolbox, verifyTronSignedMessage } = await import("@swapkit/toolboxes/tron");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  const toolbox = getTronToolbox({ signer });

  const signMessage = withVerifiedSignature({
    address,
    chain,
    sign: (message) => signer.signMessage(message),
    verify: verifyTronSignedMessage,
  });

  return { ...toolbox, address, signMessage };
}

async function getSuiWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Sui>) {
  const { getSuiToolbox } = await import("@swapkit/toolboxes/sui");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  const toolbox = getSuiToolbox({ signer });

  return { ...toolbox, address };
}

async function getTONWalletMethods({
  chain,
  derivationPath,
  dmkSession,
  onDeviceActionState,
  transport,
}: WalletMethodsParams<Chain.Ton>) {
  const { getTONToolbox } = await import("@swapkit/toolboxes/ton");
  const signer = await getLedgerClient({ chain, derivationPath, dmkSession, onDeviceActionState, transport });
  const address = await getLedgerAddress({ chain, ledgerClient: signer });
  // Signerless toolbox: it builds messages and reads balances, the device signs the external message.
  const toolbox = getTONToolbox();

  const signAndBroadcastTransaction = async (transaction: TONTransactionInput) =>
    toolbox.broadcastTransaction(await signer.signTransaction(transaction));

  const transfer = async ({ assetValue, memo, recipient, sweep }: GenericTransferParams) =>
    signAndBroadcastTransaction(
      await toolbox.createTransaction({ assetValue, memo, recipient, sender: address, sweep }),
    );

  // Same budget as TON Connect: the signerless toolbox underestimates jetton fees
  const estimateTransactionFee = ({ assetValue }: GenericTransferParams) =>
    Promise.resolve(AssetValue.from({ chain: Chain.Ton, value: assetValue.isGasAsset ? "0.01" : "0.06" }));

  const sign = () => {
    throw new SwapKitError("wallet_ledger_method_not_supported", { method: "sign", wallet: WalletOption.LEDGER });
  };

  return {
    ...toolbox,
    address,
    estimateTransactionFee,
    getAddress: () => address,
    getBalance: () => toolbox.getBalance(address),
    sign,
    signAndBroadcastTransaction,
    transfer,
  };
}

function getWalletMethods(params: WalletMethodsParams) {
  if (!isLedgerSupportedChain(params.chain)) {
    throw new SwapKitError("wallet_ledger_chain_not_supported", { chain: params.chain });
  }

  return match(params.chain)
    .with(P.union(...LEDGER_UTXO_CHAINS), (chain) => getUTXOWalletMethods({ ...params, chain }))
    .with(P.union(...LEDGER_EVM_CHAINS), (chain) => getEVMWalletMethods({ ...params, chain }))
    .with(Chain.Cosmos, (chain) => getCosmosWalletMethods({ ...params, chain }))
    .with(Chain.THORChain, (chain) => getTHORChainWalletMethods({ ...params, chain }))
    .with(Chain.Near, (chain) => getNearWalletMethods({ ...params, chain }))
    .with(Chain.Ripple, (chain) => getRippleWalletMethods({ ...params, chain }))
    .with(Chain.Stellar, (chain) => getStellarWalletMethods({ ...params, chain }))
    .with(Chain.Cardano, (chain) => getCardanoWalletMethods({ ...params, chain }))
    .with(Chain.Tron, (chain) => getTronWalletMethods({ ...params, chain }))
    .with(Chain.Sui, (chain) => getSuiWalletMethods({ ...params, chain }))
    .with(Chain.Ton, (chain) => getTONWalletMethods({ ...params, chain }))
    .exhaustive();
}

export type { LedgerDeviceActionState, LedgerDeviceActionStateHandler, LedgerDMKSession } from "./helpers";
export { disconnectLedgerDMKSession, getLedgerDMKSession, preloadLedgerDMK } from "./helpers";
