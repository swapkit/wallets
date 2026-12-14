import { hex } from "@scure/base";
import { HDKey, type Versions } from "@scure/bip32";
import {
  Chain,
  type DerivationPathArray,
  derivationPathToString,
  FeeOption,
  filterSupportedChains,
  type GenericTransferParams,
  NetworkDerivationPath,
  SKConfig,
  SwapKitError,
  type UTXOChain,
  UTXOScriptType,
  WalletOption,
} from "@swapkit/helpers";
import {
  assertDerivationIndex,
  createHDWalletHelpers,
  getNetworkForChain,
  getUTXOAccountIndexFromPath,
  getUTXOAccountPath,
  getUtxoApi,
  isSingleKeyBIP137Address,
  type UTXOToolboxes,
  type UTXOType,
  verifyBitcoinSignedMessage,
} from "@swapkit/toolboxes/utxo";
import type { BTCNetwork, PCZT, Transaction, ZcashPSBT, ZcashTransaction } from "@swapkit/utxo-signer";
import { createWallet, getWalletSupportedChains, type HardwareExtendedPublicKeyInfo } from "@swapkit/wallet-core";

import { applyMissingSpendingMetadata } from "../helpers/psbt";

type TrezorBip32Derivation = [Uint8Array, { fingerprint: number; path: number[] }];
type TrezorTapBip32Derivation = [Uint8Array, { der: { fingerprint: number; path: number[] }; hashes: Uint8Array[] }];
type TrezorCoreMode = "auto" | "iframe" | "popup" | "suite-desktop" | "suite-web";
type TrezorTransport = "BridgeTransport" | "WebUsbTransport" | "NodeUsbTransport";
type ConnectTrezorOptions = { address?: string };
type TrezorAccountRefTransaction = { details: Record<string, never>; hex: string; txid: string };
type ZcashSignableTransaction = PCZT | ZcashPSBT | ZcashTransaction;
type TrezorExtendedPublicKeyInfo = {
  accountIndex: number;
  chainCode?: string;
  depth?: number;
  fingerprint?: number;
  path: string;
  publicKey?: string;
  xpub: string;
  xpubSegwit?: string;
};

const TREZOR_CORE_MODES = new Set<TrezorCoreMode>(["auto", "iframe", "popup", "suite-desktop", "suite-web"]);
const TREZOR_TRANSPORTS = new Set<TrezorTransport>(["BridgeTransport", "WebUsbTransport", "NodeUsbTransport"]);
const DEFAULT_TREZOR_CORE_MODE: TrezorCoreMode = "auto";
const DEFAULT_TREZOR_MANIFEST = { appName: "SwapKit", appUrl: "https://swapkit.dev", email: "support@swapkit.dev" };
const DEFAULT_TREZOR_TRANSPORTS = ["WebUsbTransport" as const];
const TREZOR_KEEP_SESSION_PARAMS = { keepSession: true } as const;
const BITCOIN_CASH_SIGHASH_ALL = 0x41;
const trezorXpubCache = new Map<string, TrezorExtendedPublicKeyInfo>();
let trezorSessionDispose: Promise<void> | undefined;
const EXTENDED_KEY_VERSION_CANDIDATES = (
  [Chain.Bitcoin, Chain.BitcoinCash, Chain.Dash, Chain.Dogecoin, Chain.Litecoin] as const satisfies readonly UTXOChain[]
).map((chain) => getNetworkForChain(chain).bip32);

async function disconnectTrezorSession() {
  trezorXpubCache.clear();

  const dispose = (async () => {
    try {
      const TrezorConnect = (await import("@trezor/connect-web")).default;
      await TrezorConnect.dispose();
    } catch {
      // Ignore stale or already-disposed sessions.
    }
  })();

  trezorSessionDispose = dispose;
  await dispose;

  if (trezorSessionDispose === dispose) {
    trezorSessionDispose = undefined;
  }
}

function normalizeTrezorCoreMode(coreMode: unknown): TrezorCoreMode | undefined {
  return typeof coreMode === "string" && TREZOR_CORE_MODES.has(coreMode as TrezorCoreMode)
    ? (coreMode as TrezorCoreMode)
    : undefined;
}

function normalizeTrezorTransports(transports: unknown): TrezorTransport[] | undefined {
  if (!Array.isArray(transports)) return undefined;

  const normalized = transports.filter(
    (transport): transport is TrezorTransport =>
      typeof transport === "string" && TREZOR_TRANSPORTS.has(transport as TrezorTransport),
  );

  return normalized.length > 0 ? normalized : undefined;
}

function getTrezorManifestValue(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function getDefaultTrezorAppUrl() {
  return typeof globalThis.location !== "undefined" && globalThis.location.origin
    ? globalThis.location.origin
    : DEFAULT_TREZOR_MANIFEST.appUrl;
}

async function initTrezorConnect() {
  const TrezorConnect = (await import("@trezor/connect-web")).default;

  const trezorConfig = SKConfig.get("integrations").trezor as Record<string, unknown> | undefined;
  const {
    connectSrc,
    coreMode,
    debug,
    interactionTimeout,
    lazyLoad,
    pendingTransportEvent,
    popup,
    transportReconnect,
    transports,
    ...manifestConfig
  } = trezorConfig ?? {};
  const manifest = {
    ...manifestConfig,
    appName: getTrezorManifestValue(trezorConfig?.appName, DEFAULT_TREZOR_MANIFEST.appName),
    appUrl: getTrezorManifestValue(trezorConfig?.appUrl, getDefaultTrezorAppUrl()),
    email: getTrezorManifestValue(trezorConfig?.email, DEFAULT_TREZOR_MANIFEST.email),
  };
  const isLocalhost =
    typeof globalThis.location !== "undefined" && ["localhost", "127.0.0.1"].includes(globalThis.location.hostname);
  const resolvedCoreMode = normalizeTrezorCoreMode(coreMode) ?? DEFAULT_TREZOR_CORE_MODE;
  const resolvedTransports = normalizeTrezorTransports(transports) ?? DEFAULT_TREZOR_TRANSPORTS;

  if (trezorSessionDispose) {
    await trezorSessionDispose;
  }

  if (isLocalhost) {
    await TrezorConnect.dispose();
  }

  await TrezorConnect.init({
    connectSrc: connectSrc as string | undefined,
    coreMode: resolvedCoreMode,
    debug: debug as boolean | undefined,
    interactionTimeout: interactionTimeout as number | undefined,
    lazyLoad: (lazyLoad as boolean | undefined) ?? false,
    manifest,
    pendingTransportEvent: pendingTransportEvent as boolean | undefined,
    popup: (popup as boolean | undefined) ?? true,
    transportReconnect: transportReconnect as boolean | undefined,
    transports: resolvedTransports,
  });

  return { coreMode: resolvedCoreMode, isLocalhost, popup: (popup as boolean | undefined) ?? true, TrezorConnect };
}

export function normalizeTrezorExtendedPublicKey(xpub: string, chain: UTXOChain) {
  const targetVersions = getNetworkForChain(chain).bip32;
  const candidates = [
    targetVersions,
    ...EXTENDED_KEY_VERSION_CANDIDATES.filter(
      (versions) => versions.public !== targetVersions.public || versions.private !== targetVersions.private,
    ),
  ];
  let lastError: unknown;

  for (const versions of candidates) {
    try {
      const key = HDKey.fromExtendedKey(xpub, versions as Versions);
      if (!(key.publicKey && key.chainCode)) throw new Error("Extended key is missing public key data");

      return new HDKey({
        chainCode: key.chainCode,
        depth: key.depth,
        index: key.index,
        parentFingerprint: key.parentFingerprint,
        publicKey: key.publicKey,
        versions: targetVersions,
      }).publicExtendedKey;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Unable to parse Trezor extended public key");
}

function tryNormalizeTrezorExtendedPublicKey(xpub: string | undefined, chain: UTXOChain) {
  if (!xpub) return undefined;

  try {
    return normalizeTrezorExtendedPublicKey(xpub, chain);
  } catch {
    return xpub;
  }
}

async function decodeOpReturnData(script: Uint8Array) {
  const { Script } = await import("@swapkit/utxo-signer");

  try {
    const [opcode, data] = Script.decode(script);
    const bytes = data === 0 ? new Uint8Array() : data;
    if (opcode !== "RETURN" || !(bytes instanceof Uint8Array)) return null;

    // Trezor rebuilds the script from the data, so only accept scripts it reproduces byte for byte
    return hex.encode(Script.encode(["RETURN", bytes])) === hex.encode(script) ? hex.encode(bytes) : null;
  } catch {
    return null;
  }
}

async function toTrezorOpReturnOutput(script: Uint8Array, amount: bigint | undefined, chain: Chain) {
  if (amount !== 0n) {
    throw new SwapKitError({
      errorKey: "wallet_trezor_failed_to_sign_transaction",
      info: { chain, error: "OP_RETURN output carrying value cannot be signed" },
    });
  }

  const opReturnData = await decodeOpReturnData(script);

  if (opReturnData === null) {
    throw new SwapKitError({
      errorKey: "wallet_trezor_failed_to_sign_transaction",
      info: { chain, error: "Malformed OP_RETURN output cannot be signed" },
    });
  }

  return { amount: "0", op_return_data: opReturnData, script_type: "PAYTOOPRETURN" as const };
}

async function assertTransactionCarriesMemo(tx: Transaction, memo: string, chain: Chain) {
  if (!memo) return;

  const expected = hex.encode(new TextEncoder().encode(memo));

  for (let i = 0; i < tx.outputsLength; i++) {
    const script = tx.getOutput(i).script;
    if (script?.[0] === 0x6a && (await decodeOpReturnData(script)) === expected) return;
  }

  throw new SwapKitError({
    errorKey: "wallet_trezor_failed_to_sign_transaction",
    info: { chain, error: "Transaction does not carry the provided memo" },
  });
}

function getScriptType(chain: Chain, derivationPath: DerivationPathArray) {
  switch (derivationPath[0]) {
    case 86:
      return chain === Chain.Bitcoin
        ? ({ input: "SPENDTAPROOT", output: "PAYTOTAPROOT", utxo: UTXOScriptType.P2TR } as const)
        : null;
    case 84:
      return { input: "SPENDWITNESS", output: "PAYTOWITNESS", utxo: UTXOScriptType.P2WPKH } as const;
    case 49:
      return { input: "SPENDP2SHWITNESS", output: "PAYTOP2SHWITNESS", utxo: UTXOScriptType.P2SH_P2WPKH } as const;
    case 44:
      return { input: "SPENDADDRESS", output: "PAYTOADDRESS", utxo: UTXOScriptType.P2PKH } as const;
    default:
      return null;
  }
}

function hardenDerivationPath(derivationPath: DerivationPathArray): number[] {
  return derivationPath.map((pathElement, index) =>
    index < 3 ? ((pathElement as number) | 0x80000000) >>> 0 : (pathElement as number),
  );
}

function isTrezorBip32Derivation(value: unknown): value is TrezorBip32Derivation {
  return (
    Array.isArray(value) &&
    value[0] instanceof Uint8Array &&
    typeof value[1] === "object" &&
    value[1] !== null &&
    typeof (value[1] as { fingerprint?: unknown }).fingerprint === "number" &&
    Array.isArray((value[1] as { path?: unknown }).path)
  );
}

function getFirstBip32Derivation(input: { bip32Derivation?: unknown }): TrezorBip32Derivation | undefined {
  if (!Array.isArray(input.bip32Derivation)) return undefined;
  const [firstDerivation] = input.bip32Derivation;

  return isTrezorBip32Derivation(firstDerivation) ? firstDerivation : undefined;
}

function isTrezorTapBip32Derivation(value: unknown): value is TrezorTapBip32Derivation {
  if (!(Array.isArray(value) && value[0] instanceof Uint8Array)) return false;
  const origin = value[1] as { der?: { path?: unknown }; hashes?: unknown } | undefined;

  return Array.isArray(origin?.hashes) && Array.isArray(origin?.der?.path);
}

// Key-path origins carry no leaf hashes; take the one for the internal key, or the only one when it is unset.
function selectTapKeyOrigin(input: { tapBip32Derivation?: unknown; tapInternalKey?: Uint8Array }, inputIndex: number) {
  const origins = Array.isArray(input.tapBip32Derivation) ? input.tapBip32Derivation : [];
  if (origins.length === 0) return undefined;

  const { tapInternalKey } = input;
  const keyPathOrigins = origins.filter(
    (origin): origin is TrezorTapBip32Derivation =>
      isTrezorTapBip32Derivation(origin) &&
      origin[1].hashes.length === 0 &&
      (!tapInternalKey || hex.encode(origin[0]) === hex.encode(tapInternalKey)),
  );
  const [xOnlyKey, origin] = keyPathOrigins[0] ?? [];

  if (keyPathOrigins.length !== 1 || !(xOnlyKey && origin)) {
    throw new SwapKitError({
      errorKey: "wallet_trezor_failed_to_sign_transaction",
      info: { chain: Chain.Bitcoin, error: `Input ${inputIndex} has no single taproot key-path origin to sign with` },
    });
  }

  return { path: origin.der.path, xOnlyKey };
}

function getPrevoutAmount(input: {
  index?: number;
  nonWitnessUtxo?: { outputs?: Array<{ amount?: bigint | number }> };
  witnessUtxo?: { amount?: bigint | number };
}) {
  if (input.witnessUtxo?.amount !== undefined) return input.witnessUtxo.amount.toString();

  const prevout = input.index !== undefined ? input.nonWitnessUtxo?.outputs?.[input.index] : undefined;
  if (prevout?.amount !== undefined) return prevout.amount.toString();

  return undefined;
}

export function normalizeTrezorSignature(signatureHex: string, chain: Chain) {
  const signature = Buffer.from(signatureHex, "hex");
  const derLength = signature[1] !== undefined ? signature[1] + 2 : undefined;

  if (derLength !== undefined && signature.length === derLength) {
    return new Uint8Array([...signature, chain === Chain.BitcoinCash ? BITCOIN_CASH_SIGHASH_ALL : 0x01]);
  }

  return new Uint8Array(signature);
}

function buildPCZTInputsForTrezor(
  pczt: PCZT,
  address_n: number[],
  hexEncode: { encode: (data: Uint8Array) => string },
) {
  const inputs = [];
  for (let i = 0; i < pczt.inputsLength; i++) {
    const input = pczt.getInput(i);
    inputs.push({
      address_n,
      amount: input.value.toString(),
      prev_hash: hexEncode.encode(input.txid),
      prev_index: input.index,
      script_type: "SPENDADDRESS" as const,
    });
  }
  return inputs;
}

async function buildPCZTOutputsForTrezor(pczt: PCZT, address_n: number[], myAddress: string, chain: Chain) {
  const outputs = [];
  for (let i = 0; i < pczt.outputsLength; i++) {
    const output = pczt.getOutput(i);
    const script = output.scriptPubkey;

    if (script?.[0] === 0x6a) {
      outputs.push(await toTrezorOpReturnOutput(script, output.value, chain));
      continue;
    }

    const outputAddress = await decodeOutputAddress(script);

    if (!outputAddress && output.value > 0n) {
      throw new SwapKitError({
        errorKey: "wallet_trezor_failed_to_sign_transaction",
        info: { chain, error: "Unable to decode output address from scriptPubkey" },
      });
    }

    const isChangeAddress = outputAddress === myAddress;

    if (isChangeAddress) {
      outputs.push({ address_n, amount: output.value.toString(), script_type: "PAYTOADDRESS" as const });
    } else {
      outputs.push({ address: outputAddress, amount: output.value.toString(), script_type: "PAYTOADDRESS" as const });
    }
  }
  return outputs;
}

async function decodeOutputAddress(script: Uint8Array): Promise<string | undefined> {
  try {
    const { OutScript, Address, NETWORKS } = await import("@swapkit/utxo-signer");
    const decoded = OutScript.decode(script);
    if (decoded.type === "pkh" || decoded.type === "pk") {
      return Address(NETWORKS.zcash).encode(decoded);
    }
  } catch {
    // ignore decode errors
  }
  return undefined;
}

// The signed PCZT takes the v5 header Trezor signed, so the extracted transaction matches the signatures
async function extractSignaturesFromSignedTx(signedTxHex: string, pczt: PCZT): Promise<PCZT> {
  const { ZcashTransaction: ZcashTx, Script, createPCZT } = await import("@swapkit/utxo-signer");
  const signedTx = ZcashTx.fromHex(signedTxHex, { allowUnknownOutputs: true });
  const signedPczt = createPCZT({
    coinType: pczt.getGlobal().coinType,
    consensusBranchId: signedTx.consensusBranchId,
    expiryHeight: signedTx.expiryHeight,
    lockTime: signedTx.lockTime,
    version: signedTx.version,
    versionGroupId: signedTx.versionGroupId,
  });
  for (let i = 0; i < pczt.inputsLength; i++) signedPczt.addInput(pczt.getInput(i));
  for (let i = 0; i < pczt.outputsLength; i++) signedPczt.addOutput(pczt.getOutput(i));

  for (let i = 0; i < signedTx.inputsLength; i++) {
    const signedInput = signedTx.getInput(i);
    // utxo-signer 3.2 parses the signature script into scriptSig; 3.1 put it in script.
    const script = signedInput.scriptSig ?? signedInput.script;
    if (script && script.length > 0) {
      const scriptParts = Script.decode(script);
      if (scriptParts.length >= 2) {
        signedPczt.addSignature(i, scriptParts[1] as Uint8Array, scriptParts[0] as Uint8Array);
      }
    }
  }
  return signedPczt;
}

// A transaction parsed from raw bytes carries no input amounts, and v5 signing commits to them
async function resolveZcashInputAmounts(tx: ZcashTransaction): Promise<UTXOType[]> {
  const { hex: hexEncode } = await import("@scure/base");
  const zcashApi = getUtxoApi(Chain.Zcash);
  const previousTransactions = new Map<string, ReturnType<typeof zcashApi.getTransactionDetails>>();

  return Promise.all(
    Array.from({ length: tx.inputsLength }, async (_, inputIndex) => {
      const input = tx.getInput(inputIndex);
      const hash = hexEncode.encode(input.txid);
      if (input.value && input.value > 0n) return { hash, index: input.index, value: Number(input.value) };

      const previous = previousTransactions.get(hash) ?? zcashApi.getTransactionDetails(hash);
      previousTransactions.set(hash, previous);
      const output = (await previous).outputs.find(({ index }) => index === input.index);
      if (!output || !(output.value > 0)) {
        throw new SwapKitError({
          errorKey: "wallet_missing_params",
          info: { chain: Chain.Zcash, inputIndex, reason: "Unable to resolve the Zcash input amount", txid: hash },
        });
      }

      return { hash, index: input.index, value: output.value };
    }),
  );
}

function buildZcashTxInputsForTrezor(
  tx: ZcashTransaction,
  utxoInputs: UTXOType[],
  address_n: number[],
  hexEncode: { encode: (data: Uint8Array) => string },
) {
  const inputs = [];
  for (let i = 0; i < tx.inputsLength; i++) {
    const input = tx.getInput(i);
    const utxoInfo = utxoInputs[i];
    inputs.push({
      address_n,
      amount: utxoInfo?.value?.toString() || input.value?.toString() || "0",
      prev_hash: input.txid ? hexEncode.encode(input.txid) : "",
      prev_index: input.index ?? 0,
      script_type: "SPENDADDRESS" as const,
    });
  }
  return inputs;
}

async function buildZcashTxOutputsForTrezor({
  addressN,
  chain,
  myAddress,
  network,
  tx,
}: {
  addressN: number[];
  chain: Chain;
  myAddress: string;
  network: BTCNetwork;
  tx: ZcashTransaction;
}) {
  const outputs = [];
  for (let i = 0; i < tx.outputsLength; i++) {
    const output = tx.getOutput(i);
    const outputAddress = tx.getOutputAddress(i, network);
    const script = output.script;

    if (script?.[0] === 0x6a) {
      outputs.push(await toTrezorOpReturnOutput(script, output.amount, chain));
      continue;
    }

    if (!outputAddress && (output.amount ?? 0n) > 0n) {
      throw new SwapKitError({
        errorKey: "wallet_trezor_failed_to_sign_transaction",
        info: { chain, error: "Unable to decode output address" },
      });
    }

    const isChangeAddress = outputAddress === myAddress;
    const outputParam = isChangeAddress || !outputAddress ? { address_n: addressN } : { address: outputAddress };
    outputs.push({ ...outputParam, amount: output.amount?.toString() || "0", script_type: "PAYTOADDRESS" as const });
  }
  return outputs;
}

type ZcashTrezorSignRequest = {
  branchId: number;
  expiry: number;
  inputs: { amount: string; prev_hash: string; prev_index: number }[];
  locktime: number;
  outputs: { address?: string; amount: string; script_type: string }[];
};

type ZcashTrezorHeader = { version: number; versionGroupId: number };

function describeZcashSignRequest({ inputs, outputs, ...header }: ZcashTrezorSignRequest & ZcashTrezorHeader) {
  const sum = (amounts: { amount: string }[]) => amounts.reduce((total, { amount }) => total + BigInt(amount), 0n);
  const inputTotal = sum(inputs);
  const outputTotal = sum(outputs);

  return {
    ...header,
    fee: (inputTotal - outputTotal).toString(),
    inputAmounts: inputs.map(({ amount }) => amount),
    inputs: inputs.map(({ prev_hash, prev_index }) => `${prev_hash}:${prev_index}`),
    inputTotal: inputTotal.toString(),
    outputs: outputs.map(({ address, amount, script_type }) => ({
      amount,
      kind: script_type === "PAYTOOPRETURN" ? "op_return" : address ? "external" : "change",
    })),
    outputTotal: outputTotal.toString(),
  };
}

async function buildUtxoOutputsForTrezor(
  tx: Transaction,
  network: BTCNetwork,
  address_n: number[],
  myAddress: string,
  chain: Chain,
  scriptType: { input: string; output: string },
  toCashAddress: (addr: string) => string,
  stripPrefix: (addr: string) => string,
) {
  const outputs: any[] = [];
  for (let i = 0; i < tx.outputsLength; i++) {
    const output = tx.getOutput(i);
    const outputAddress = tx.getOutputAddress(i, network);

    if (output.script?.[0] === 0x6a) {
      outputs.push(await toTrezorOpReturnOutput(output.script, output.amount, chain));
      continue;
    }

    if (!outputAddress) {
      throw new SwapKitError({
        errorKey: "wallet_trezor_failed_to_sign_transaction",
        info: { chain, error: "Unable to decode output address from scriptPubkey" },
      });
    }

    if (output.amount === undefined) {
      throw new SwapKitError({
        errorKey: "wallet_trezor_failed_to_sign_transaction",
        info: { chain, error: "Output amount is missing" },
      });
    }

    const isBch = chain === Chain.BitcoinCash;
    const cashAddrWithPrefix = isBch ? toCashAddress(outputAddress) : outputAddress;
    const isChangeAddress = isBch
      ? stripPrefix(cashAddrWithPrefix) === stripPrefix(myAddress)
      : cashAddrWithPrefix === myAddress;

    outputs.push(
      isChangeAddress
        ? { address_n, amount: output.amount.toString(), script_type: scriptType.output }
        : { address: cashAddrWithPrefix, amount: output.amount.toString(), script_type: "PAYTOADDRESS" },
    );
  }
  return outputs;
}

function shouldUseTrezorPsbtSigner(chain: Chain) {
  return chain === Chain.Bitcoin || chain === Chain.Litecoin;
}

function shouldUseTrezorSerializedSigner(chain: Chain) {
  return chain === Chain.BitcoinCash || chain === Chain.Dash || chain === Chain.Dogecoin;
}

function buildTrezorRefTxs(chain: Chain, inputs: UTXOType[]): TrezorAccountRefTransaction[] | undefined {
  if (chain !== Chain.Dash) return undefined;

  const refs = new Map<string, TrezorAccountRefTransaction>();

  for (const input of inputs) {
    if (!input.txHex) {
      throw new SwapKitError({
        errorKey: "wallet_trezor_failed_to_sign_transaction",
        info: { chain, error: `Missing previous transaction hex for ${input.hash}:${input.index}` },
      });
    }

    refs.set(input.hash, { details: {}, hex: input.txHex, txid: input.hash });
  }

  return [...refs.values()];
}

async function getTrezorWallet<T extends Chain>({
  address: providedAddress,
  chain,
  derivationPath,
}: {
  address?: string;
  chain: T;
  derivationPath: DerivationPathArray;
}) {
  switch (chain) {
    case Chain.Arbitrum:
    case Chain.Arc:
    case Chain.Aurora:
    case Chain.Avalanche:
    case Chain.Base:
    case Chain.Berachain:
    case Chain.BinanceSmartChain:
    case Chain.Ethereum:
    case Chain.Gnosis:
    case Chain.Hyperevm:
    case Chain.Monad:
    case Chain.Optimism:
    case Chain.Polygon:
    case Chain.Robinhood:
    case Chain.XLayer: {
      const { getProvider, getEvmToolboxAsync } = await import("@swapkit/toolboxes/evm");
      const { getEVMSigner } = await import("./evmSigner");

      const provider = await getProvider(chain);
      const signer = await getEVMSigner({ chain, derivationPath, provider });
      const address = await signer.getAddress();
      const toolbox = await getEvmToolboxAsync(chain, { provider, signer });

      return { ...toolbox, address };
    }

    case Chain.Cardano: {
      const { getCardanoToolbox } = await import("@swapkit/toolboxes/cardano");
      const { getCardanoSigner } = await import("./cardanoSigner");

      const connect = await import("@trezor/connect-web");
      const signer = await getCardanoSigner({ connect, derivationPath });
      const address = signer.getAddress();
      const toolbox = getCardanoToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Hype: {
      const { getHyperCoreToolbox } = await import("@swapkit/toolboxes/hypercore");
      const { getHyperCoreSigner } = await import("./hypercoreSigner");

      const signer = getHyperCoreSigner({ address: providedAddress, derivationPath });
      const address = await signer.getAddress();
      const toolbox = getHyperCoreToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Ripple: {
      const { getRippleToolbox } = await import("@swapkit/toolboxes/ripple");
      const { getRippleSigner } = await import("./rippleSigner");

      const signer = getRippleSigner({ derivationPath });
      const address = providedAddress ?? (await signer.getAddress());
      const toolbox = getRippleToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Solana: {
      const { getSolanaToolbox } = await import("@swapkit/toolboxes/solana");
      const { getSolanaSigner } = await import("./solanaSigner");

      const signer = getSolanaSigner({ address: providedAddress, derivationPath });
      const address = providedAddress ?? (await signer.getAddress());
      const toolbox = getSolanaToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Stellar: {
      const { getStellarToolbox } = await import("@swapkit/toolboxes/stellar");
      const { getStellarSigner } = await import("./stellarSigner");

      const signer = getStellarSigner({ derivationPath });
      const address = providedAddress ?? (await signer.getAddress());
      const toolbox = getStellarToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Tron: {
      const { getTronToolbox } = await import("@swapkit/toolboxes/tron");
      const { getTronSigner } = await import("./tronSigner");

      const signer = getTronSigner({ address: providedAddress, derivationPath });
      const address = await signer.getAddress();
      const toolbox = getTronToolbox({ signer });

      return { ...toolbox, address };
    }

    case Chain.Zcash: {
      const { getUtxoToolbox } = await import("@swapkit/toolboxes/utxo");

      const coin = chain.toLowerCase();
      const derivationPathStr = derivationPathToString(derivationPath);

      const getAddress = async () => {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const { success, payload } = await TrezorConnect.getAddress({ coin, path: derivationPathStr });

        if (!success) {
          throw new SwapKitError({
            errorKey: "wallet_trezor_failed_to_get_address",
            info: { chain, error: (payload as { error: string; code?: string }).error || "Unknown error" },
          });
        }

        return payload.address;
      };

      const address = providedAddress ?? (await getAddress());

      // Always v5: v4 signing makes Connect fetch previous transactions, and it cannot parse v6 ones
      const signWithTrezor = async (request: ZcashTrezorSignRequest, signingPath: "pczt" | "transaction") => {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const { ZcashVersion, ZcashVersionGroupId } = await import("@swapkit/utxo-signer");
        const signRequest = { ...request, version: ZcashVersion.NU5, versionGroupId: ZcashVersionGroupId.NU5 };
        const result = await TrezorConnect.signTransaction({ ...signRequest, coin, overwintered: true } as Parameters<
          typeof TrezorConnect.signTransaction
        >[0]);

        if (!result.success) {
          throw new SwapKitError({
            errorKey: "wallet_trezor_failed_to_sign_transaction",
            info: {
              ...result.payload,
              chain,
              derivationPath,
              request: describeZcashSignRequest(signRequest),
              signingPath,
            },
          });
        }

        return result.payload.serializedTx;
      };

      const signPCZTWithSerializedTx = async (pczt: PCZT) => {
        const { hex: hexEncode } = await import("@scure/base");
        const address_n = hardenDerivationPath(derivationPath);
        const global = pczt.getGlobal();

        const inputs = buildPCZTInputsForTrezor(pczt, address_n, hexEncode);
        const outputs = await buildPCZTOutputsForTrezor(pczt, address_n, address, chain);
        const request = {
          branchId: global.consensusBranchId,
          expiry: global.expiryHeight,
          inputs,
          locktime: global.lockTime,
          outputs,
        };
        const serializedTx = await signWithTrezor(request, "pczt");

        return { serializedTx, signedPczt: await extractSignaturesFromSignedTx(serializedTx, pczt) };
      };

      const parseSignedZcashTransaction = async (signedTxHex: string) => {
        const { ZcashTransaction: ZcashTx } = await import("@swapkit/utxo-signer");
        return ZcashTx.fromHex(signedTxHex, { allowUnknownOutputs: true });
      };

      const signZcashTransactionWithSerializedTx = async (tx: ZcashTransaction) => {
        const { hex: hexEncode } = await import("@scure/base");
        const { NETWORKS } = await import("@swapkit/utxo-signer");
        const address_n = hardenDerivationPath(derivationPath);

        const inputs = buildZcashTxInputsForTrezor(tx, await resolveZcashInputAmounts(tx), address_n, hexEncode);
        const outputs = await buildZcashTxOutputsForTrezor({
          addressN: address_n,
          chain,
          myAddress: address,
          network: NETWORKS.zcash,
          tx,
        });

        const request = {
          branchId: tx.consensusBranchId,
          expiry: tx.expiryHeight,
          inputs,
          locktime: tx.lockTime,
          outputs,
        };
        const serializedTx = await signWithTrezor(request, "transaction");

        return { serializedTx, signedTx: await parseSignedZcashTransaction(serializedTx) };
      };

      const signer = {
        getAddress: async () => address,

        signPCZT: async (pczt: PCZT): Promise<PCZT> => {
          return (await signPCZTWithSerializedTx(pczt)).signedPczt;
        },

        signTransaction: async (tx: ZcashSignableTransaction): Promise<ZcashTransaction> => {
          if ("toPCZT" in tx) {
            const { serializedTx } = await signPCZTWithSerializedTx(tx.toPCZT());
            return parseSignedZcashTransaction(serializedTx);
          }

          if ("getGlobal" in tx) {
            const { serializedTx } = await signPCZTWithSerializedTx(tx);
            return parseSignedZcashTransaction(serializedTx);
          }

          return (await signZcashTransactionWithSerializedTx(tx)).signedTx;
        },
      };

      const toolbox = getUtxoToolbox(Chain.Zcash, { signer });

      const signAndBroadcastTransaction = async (tx: ZcashSignableTransaction) => {
        if ("toPCZT" in tx) {
          const { serializedTx } = await signPCZTWithSerializedTx(tx.toPCZT());
          return toolbox.broadcastTx(serializedTx);
        }

        if ("getGlobal" in tx) {
          const { serializedTx } = await signPCZTWithSerializedTx(tx);
          return toolbox.broadcastTx(serializedTx);
        }

        const { serializedTx } = await signZcashTransactionWithSerializedTx(tx);
        return toolbox.broadcastTx(serializedTx);
      };

      const transfer = async ({ recipient, feeOptionKey, feeRate: paramFeeRate, ...rest }: GenericTransferParams) => {
        if (!(address && recipient)) {
          throw new SwapKitError({
            errorKey: "wallet_missing_params",
            info: { address, recipient, wallet: WalletOption.TREZOR },
          });
        }

        const feeRate = paramFeeRate || (await toolbox.getFeeRates())[feeOptionKey || FeeOption.Fast];
        const { tx } = await toolbox.createTransaction({
          ...rest,
          feeRate,
          fetchTxHex: false,
          recipient,
          sender: address,
        });
        const { serializedTx } = await signZcashTransactionWithSerializedTx(tx);

        return toolbox.broadcastTx(serializedTx);
      };

      return { ...toolbox, address, signAndBroadcastTransaction, signPCZT: signer.signPCZT, transfer };
    }

    case Chain.Bitcoin:
    case Chain.BitcoinCash:
    case Chain.Dash:
    case Chain.Dogecoin:
    case Chain.Litecoin: {
      const { toCashAddress, getUtxoToolbox, stripPrefix } = await import("@swapkit/toolboxes/utxo");
      const utxoChain = chain as UTXOChain;
      const scriptType = getScriptType(chain, derivationPath);

      if (!scriptType) {
        throw new SwapKitError({ errorKey: "wallet_trezor_derivation_path_not_supported", info: { derivationPath } });
      }

      const resolvedScriptType = scriptType;
      const isTaproot = scriptType.utxo === UTXOScriptType.P2TR;
      const toolboxParams = { scriptType: scriptType.utxo };
      const coin = chain.toLowerCase();

      const getAddress = async (path: DerivationPathArray = derivationPath) => {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const pathString = derivationPathToString(path);
        const { success, payload } = await TrezorConnect.getAddress({
          coin,
          ...TREZOR_KEEP_SESSION_PARAMS,
          path: pathString,
          showOnTrezor: false,
        });

        if (!success) {
          throw new SwapKitError({
            errorKey: "wallet_trezor_failed_to_get_address",
            info: { chain, error: (payload as { error: string; code?: string }).error || "Unknown error" },
          });
        }

        if (chain === Chain.BitcoinCash) {
          return stripPrefix(payload.address);
        }

        return payload.address;
      };

      const address = providedAddress ?? (await getAddress());
      const baseToolbox = getUtxoToolbox(chain, toolboxParams);

      const signMessage = isSingleKeyBIP137Address(address, utxoChain)
        ? async (message: string) => {
            const TrezorConnect = (await import("@trezor/connect-web")).default;
            const { success, payload } = await TrezorConnect.signMessage({
              coin,
              ...TREZOR_KEEP_SESSION_PARAMS,
              message,
              path: derivationPathToString(derivationPath),
            });

            if (!success) {
              throw new SwapKitError({
                errorKey: "toolbox_utxo_message_signing_failed",
                info: { chain, error: payload.error || "Unknown error" },
              });
            }

            const signer = chain === Chain.BitcoinCash ? stripPrefix(payload.address) : payload.address;
            const { signature } = payload;
            if (signer !== address || !verifyBitcoinSignedMessage({ address, chain: utxoChain, message, signature })) {
              throw new SwapKitError({
                errorKey: "toolbox_utxo_message_signing_failed",
                info: { address, chain, error: "Signature does not match the connected address", signer },
              });
            }

            return signature;
          }
        : undefined;

      const signTransaction = async (tx: Transaction, inputs: UTXOType[], memo = "") => {
        await assertTransactionCarriesMemo(tx, memo, chain);

        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const address_n = hardenDerivationPath(derivationPath);
        const network = getNetworkForChain(chain as UTXOChain);

        const outputs = await buildUtxoOutputsForTrezor(
          tx,
          network,
          address_n,
          address,
          chain,
          resolvedScriptType,
          toCashAddress,
          stripPrefix,
        );

        const trezorInputs = inputs.map(({ hash, index, value }) => ({
          address_n,
          amount: value,
          prev_hash: hash,
          prev_index: index,
          script_type: resolvedScriptType.input,
        }));

        const result = await TrezorConnect.signTransaction({
          coin,
          inputs: trezorInputs,
          outputs,
          refTxs: buildTrezorRefTxs(chain, inputs) as never,
        });

        if (result.success) {
          return result.payload.serializedTx;
        }

        const payload = result.payload as { error?: string; code?: string };
        throw new SwapKitError({
          errorKey: "wallet_trezor_failed_to_sign_transaction",
          info: { chain, code: payload?.code ?? "unknown", error: payload?.error ?? "unknown", payload },
        });
      };

      const signPsbtTransaction = async (tx: Transaction): Promise<Transaction> => {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const { hex: hexEncode } = await import("@scure/base");
        const address_n = hardenDerivationPath(derivationPath);
        const network = getNetworkForChain(chain as UTXOChain);
        let fallbackPublicKey: Uint8Array | undefined;

        async function getFallbackDerivation(): Promise<TrezorBip32Derivation> {
          if (!fallbackPublicKey) {
            const accountInfo = await getExtendedPublicKeyInfo();
            const accountKey = HDKey.fromExtendedKey(accountInfo.xpub, network.bip32);
            const leaf = accountKey.derive(`m/${Number(derivationPath[3] ?? 0)}/${Number(derivationPath[4] ?? 0)}`);

            if (!leaf.publicKey) {
              throw new SwapKitError({
                errorKey: "wallet_trezor_failed_to_get_public_key",
                info: { chain, error: "Unable to derive Trezor leaf public key from account xpub" },
              });
            }

            fallbackPublicKey = leaf.publicKey;
          }

          return [fallbackPublicKey, { fingerprint: 0, path: address_n }];
        }

        const signerPubkeys: Uint8Array[] = [];
        const trezorInputs = [];

        async function prepareInputForSigning(inputIndex: number, input: ReturnType<Transaction["getInput"]>) {
          if (isTaproot) {
            let keyOrigin = selectTapKeyOrigin(input, inputIndex);

            if (!keyOrigin) {
              const [publicKey, { path }] = await getFallbackDerivation();
              keyOrigin = { path, xOnlyKey: publicKey.slice(1) };
              tx.updateInput(inputIndex, {
                tapBip32Derivation: [[keyOrigin.xOnlyKey, { der: { fingerprint: 0, path }, hashes: [] }]],
              });
            }

            // A BIP86 key-path input's internal key is the x-only key its origin names.
            if (!input.tapInternalKey) tx.updateInput(inputIndex, { tapInternalKey: keyOrigin.xOnlyKey });
            return keyOrigin.path;
          }

          const existingDerivation = getFirstBip32Derivation(input);
          const derivation = existingDerivation ?? (await getFallbackDerivation());
          signerPubkeys[inputIndex] = derivation[0];

          if (!existingDerivation) {
            tx.updateInput(inputIndex, { bip32Derivation: [derivation] });
          }

          await applyMissingSpendingMetadata({ chain: utxoChain, indexes: [inputIndex], publicKey: derivation[0], tx });
          return derivation[1].path;
        }

        for (let inputIndex = 0; inputIndex < tx.inputsLength; inputIndex++) {
          const input = tx.getInput(inputIndex);
          const amount = getPrevoutAmount(input);

          if (!input.txid || input.index === undefined || !amount) {
            throw new SwapKitError({
              errorKey: "wallet_trezor_failed_to_sign_transaction",
              info: { chain, error: `Input ${inputIndex} is missing prevout data required by Trezor` },
            });
          }

          const inputAddressN = await prepareInputForSigning(inputIndex, input);

          trezorInputs.push({
            address_n: inputAddressN,
            amount,
            prev_hash: hexEncode.encode(input.txid),
            prev_index: input.index,
            script_type: resolvedScriptType.input,
            ...(input.sequence !== undefined ? { sequence: input.sequence } : {}),
          });
        }

        const outputs = await buildUtxoOutputsForTrezor(
          tx,
          network,
          address_n,
          address,
          chain,
          resolvedScriptType,
          toCashAddress,
          stripPrefix,
        );

        const result = await TrezorConnect.signTransaction({
          coin,
          ...TREZOR_KEEP_SESSION_PARAMS,
          inputs: trezorInputs,
          locktime: tx.lockTime,
          outputs,
          version: tx.version,
        });

        if (!result.success) {
          const payload = result.payload as { error?: string; code?: string };
          throw new SwapKitError({
            errorKey: "wallet_trezor_failed_to_sign_transaction",
            info: { chain, code: payload?.code ?? "unknown", error: payload?.error ?? "unknown", payload },
          });
        }

        result.payload.signatures.forEach((signatureHex, inputIndex) => {
          if (!signatureHex) return;

          // Taproot key-path signatures are Schnorr, not DER, and finalize from tapKeySig.
          if (isTaproot) {
            tx.updateInput(inputIndex, { tapKeySig: hexEncode.decode(signatureHex) });
            return;
          }

          const pubkey = signerPubkeys[inputIndex];
          if (!pubkey) return;

          tx.updateInput(inputIndex, { partialSig: [[pubkey, normalizeTrezorSignature(signatureHex, chain)]] });
        });

        return tx;
      };

      const signSerializedTransaction = async (tx: Transaction) => {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const { hex: hexEncode } = await import("@scure/base");
        const address_n = hardenDerivationPath(derivationPath);
        const network = getNetworkForChain(chain as UTXOChain);

        const trezorInputs = [];
        for (let inputIndex = 0; inputIndex < tx.inputsLength; inputIndex++) {
          const input = tx.getInput(inputIndex);
          const amount = getPrevoutAmount(input);

          if (!input.txid || input.index === undefined || !amount) {
            throw new SwapKitError({
              errorKey: "wallet_trezor_failed_to_sign_transaction",
              info: { chain, error: `Input ${inputIndex} is missing prevout data required by Trezor` },
            });
          }

          trezorInputs.push({
            address_n,
            amount,
            prev_hash: hexEncode.encode(input.txid),
            prev_index: input.index,
            script_type: resolvedScriptType.input,
            ...(input.sequence !== undefined ? { sequence: input.sequence } : {}),
          });
        }

        const outputs = await buildUtxoOutputsForTrezor(
          tx,
          network,
          address_n,
          address,
          chain,
          resolvedScriptType,
          toCashAddress,
          stripPrefix,
        );

        const result = await TrezorConnect.signTransaction({
          coin,
          inputs: trezorInputs,
          locktime: tx.lockTime,
          outputs,
          version: tx.version,
        });

        if (result.success) {
          return result.payload.serializedTx;
        }

        const payload = result.payload as { error?: string; code?: string };
        throw new SwapKitError({
          errorKey: "wallet_trezor_failed_to_sign_transaction",
          info: { chain, code: payload?.code ?? "unknown", error: payload?.error ?? "unknown", payload },
        });
      };

      const signTransactionWithMultipleInputs = async (
        tx: Transaction,
        inputs: Array<{
          derivationIndex: number;
          hash: string;
          index: number;
          isChange: boolean;
          txHex?: string;
          value: number;
        }>,
        memo = "",
      ) => {
        await assertTransactionCarriesMemo(tx, memo, chain);

        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const network = getNetworkForChain(chain as UTXOChain);
        const baseAddressN = hardenDerivationPath(derivationPath.slice(0, 3) as unknown as DerivationPathArray);

        const outputs = await buildUtxoOutputsForTrezor(
          tx,
          network,
          baseAddressN,
          address,
          chain,
          resolvedScriptType,
          toCashAddress,
          stripPrefix,
        );

        const trezorInputs = inputs.map(({ hash, index: inputIndex, value, derivationIndex, isChange }) => {
          const changePath = isChange ? 1 : 0;
          const inputAddressN = [...baseAddressN, changePath, derivationIndex];
          return {
            address_n: inputAddressN,
            amount: value,
            prev_hash: hash,
            prev_index: inputIndex,
            script_type: resolvedScriptType.input,
          };
        });

        const result = await TrezorConnect.signTransaction({
          coin,
          inputs: trezorInputs,
          outputs,
          refTxs: buildTrezorRefTxs(chain, inputs) as never,
        });

        if (result.success) {
          return result.payload.serializedTx;
        }

        throw new SwapKitError({
          errorKey: "wallet_trezor_failed_to_sign_transaction",
          info: { chain, error: (result.payload as { error: string; code?: string }).error },
        });
      };

      const transferFromMultipleAddresses = async ({
        utxos,
        recipient,
        assetValue,
        memo,
        feeRate,
        feeOptionKey,
      }: {
        utxos: Array<{
          hash: string;
          index: number;
          value: number;
          txHex?: string;
          derivationIndex: number;
          isChange: boolean;
          address: string;
        }>;
        recipient: string;
        assetValue: { getBaseValue: (unit: string) => number; chain: string };
        memo?: string;
        feeRate?: number;
        feeOptionKey?: (typeof FeeOption)[keyof typeof FeeOption];
      }) => {
        const toolbox = getUtxoToolbox(chain, toolboxParams);
        const txFeeRate = feeRate || (await toolbox.getFeeRates())[feeOptionKey || FeeOption.Fast];

        const { tx, inputs: selectedInputs } = await toolbox.createTransaction({
          assetValue: assetValue as any,
          feeRate: txFeeRate,
          fetchTxHex: chain === Chain.Dash,
          memo,
          recipient,
          sender: address,
        });

        const inputsWithDerivation = selectedInputs.map((input: { hash: string; index: number; value: number }) => {
          const utxoInfo = utxos.find((u) => u.hash === input.hash && u.index === input.index);
          return {
            ...input,
            derivationIndex: utxoInfo?.derivationIndex ?? 0,
            isChange: utxoInfo?.isChange ?? false,
            txHex: utxoInfo?.txHex,
          };
        });

        const signedTxHex = await signTransactionWithMultipleInputs(tx as Transaction, inputsWithDerivation, memo);
        return toolbox.broadcastTx(signedTxHex);
      };

      const transfer = async ({
        recipient,
        feeOptionKey,
        feeRate: paramFeeRate,
        memo,
        ...rest
      }: GenericTransferParams) => {
        if (!(address && recipient)) {
          throw new SwapKitError({
            errorKey: "wallet_missing_params",
            info: { address, memo, recipient, wallet: WalletOption.TREZOR },
          });
        }

        const toolbox = getUtxoToolbox(chain, toolboxParams);

        const feeRate = paramFeeRate || (await toolbox.getFeeRates())[feeOptionKey || FeeOption.Fast];

        const createTxMethod = (toolbox as UTXOToolboxes["BTC"]).createTransaction;

        const { tx, inputs } = await createTxMethod({
          ...rest,
          feeRate,
          fetchTxHex: chain === Chain.Dash,
          memo,
          recipient,
          sender: address,
        });

        const signedTxHex = await signTransaction(tx, inputs, memo);
        const txHash = await toolbox.broadcastTx(signedTxHex);

        return txHash;
      };

      const toolbox = shouldUseTrezorPsbtSigner(chain)
        ? await getUtxoToolbox(utxoChain, {
            ...toolboxParams,
            signer: { getAddress: async () => address, signTransaction: signPsbtTransaction },
          })
        : baseToolbox;

      const signAndBroadcastTransaction = shouldUseTrezorSerializedSigner(chain)
        ? async (tx: Transaction) => baseToolbox.broadcastTx(await signSerializedTransaction(tx))
        : toolbox.signAndBroadcastTransaction;
      const walletSignTransaction = shouldUseTrezorPsbtSigner(chain) ? toolbox.signTransaction : signTransaction;
      const walletTransfer = shouldUseTrezorPsbtSigner(chain) ? toolbox.transfer : transfer;

      async function getExtendedPublicKeyInfo({ accountIndex }: { accountIndex?: number } = {}) {
        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const resolvedAccountPath = getUTXOAccountPath({ accountIndex, chain: utxoChain, derivationPath });
        const path = derivationPathToString(resolvedAccountPath);
        const cacheKey = `${chain}:${path}`;
        const cached = trezorXpubCache.get(cacheKey);
        if (cached) return cached;

        const result = await TrezorConnect.getPublicKey({ coin, path });
        const { success, payload } = result;

        if (!success) {
          throw new SwapKitError({
            errorKey: "wallet_trezor_failed_to_get_public_key",
            info: { chain, error: (payload as { error: string; code?: string }).error || "Unknown error" },
          });
        }

        const xpub = normalizeTrezorExtendedPublicKey(payload.xpub, utxoChain);
        const xpubSegwit = tryNormalizeTrezorExtendedPublicKey(payload.xpubSegwit, utxoChain);
        const info = {
          accountIndex: getUTXOAccountIndexFromPath(resolvedAccountPath),
          chainCode: payload.chainCode,
          depth: payload.depth,
          fingerprint: payload.fingerprint,
          path: payload.serializedPath,
          publicKey: payload.publicKey,
          xpub,
          xpubSegwit,
        };

        trezorXpubCache.set(cacheKey, info);
        return info;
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
        assertDerivationIndex("index", index);

        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const resolvedAccountPath = getUTXOAccountPath({ accountIndex, chain: utxoChain, derivationPath });
        const fullPath = `${derivationPathToString(resolvedAccountPath)}/${Number(change)}/${index}`;

        const { success, payload } = await TrezorConnect.getAddress({
          coin,
          ...TREZOR_KEEP_SESSION_PARAMS,
          path: fullPath,
          showOnTrezor: false,
        });

        if (!success) {
          return undefined;
        }

        let finalAddress = payload.address;
        if (chain === Chain.BitcoinCash) {
          const bchToolbox = await getUtxoToolbox(chain as typeof Chain.BitcoinCash);
          finalAddress = bchToolbox.stripPrefix(payload.address);
        }

        const pubKeyResult = await TrezorConnect.getPublicKey({
          coin,
          ...TREZOR_KEEP_SESSION_PARAMS,
          path: fullPath,
          scriptType: resolvedScriptType.input,
          showOnTrezor: false,
        });
        const pubkey = pubKeyResult.success ? pubKeyResult.payload.publicKey : "";

        return {
          accountIndex: getUTXOAccountIndexFromPath(resolvedAccountPath),
          address: finalAddress,
          change,
          index,
          path: fullPath,
          pubkey,
        };
      }

      async function deriveAddressesBatch({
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

        const TrezorConnect = (await import("@trezor/connect-web")).default;
        const resolvedAccountPath = getUTXOAccountPath({ accountIndex, chain: utxoChain, derivationPath });
        const accountPath = derivationPathToString(resolvedAccountPath);

        const paths = Array.from({ length: count }, (_, i) => ({
          coin,
          path: `${accountPath}/${Number(change)}/${startIndex + i}`,
          showOnTrezor: false,
        }));

        const { success, payload } = await TrezorConnect.getAddress({ ...TREZOR_KEEP_SESSION_PARAMS, bundle: paths });

        if (!success || !Array.isArray(payload)) {
          return [];
        }

        const addresses = await Promise.all(
          payload.map(async (result, i) => {
            let finalAddress = result.address;
            if (chain === Chain.BitcoinCash) {
              const bchToolbox = await getUtxoToolbox(chain as typeof Chain.BitcoinCash);
              finalAddress = bchToolbox.stripPrefix(result.address);
            }

            return {
              accountIndex: getUTXOAccountIndexFromPath(resolvedAccountPath),
              address: finalAddress,
              change,
              index: startIndex + i,
              path: `${accountPath}/${Number(change)}/${startIndex + i}`,
              pubkey: "",
            };
          }),
        );

        return addresses;
      }

      const hdHelpers = createHDWalletHelpers({
        chain,
        deriveAddress: deriveAddressAtIndex,
        getBalance: toolbox.getBalance,
        getUtxos: (addr: string) => getUtxoApi(chain).getUtxos({ address: addr, fetchTxHex: true }),
      });

      return {
        ...toolbox,
        ...hdHelpers,
        address,
        deriveAddressAtIndex,
        deriveAddresses: deriveAddressesBatch,
        getExtendedPublicKey,
        getExtendedPublicKeyInfo,
        signAndBroadcastTransaction,
        signing: { message: !!signMessage },
        signMessage,
        signTransaction: walletSignTransaction,
        signTransactionWithMultipleInputs,
        transfer: walletTransfer,
        transferFromMultipleAddresses,
      };
    }

    default:
      throw new SwapKitError({ errorKey: "wallet_chain_not_supported", info: { chain, wallet: WalletOption.TREZOR } });
  }
}

export async function getTrezorExtendedPublicKey(
  chain: Chain,
  derivationPath?: DerivationPathArray,
  { accountIndex }: { accountIndex?: number } = {},
): Promise<HardwareExtendedPublicKeyInfo | undefined> {
  if (![Chain.BitcoinCash, Chain.Bitcoin, Chain.Dash, Chain.Dogecoin, Chain.Litecoin, Chain.Zcash].includes(chain)) {
    throw new SwapKitError({ errorKey: "wallet_chain_not_supported", info: { chain, wallet: WalletOption.TREZOR } });
  }

  const { TrezorConnect } = await initTrezorConnect();
  const utxoChain = chain as UTXOChain;
  const resolvedDerivationPath = derivationPath ?? (NetworkDerivationPath[chain] as DerivationPathArray);
  const coin = chain.toLowerCase();

  const resolvedAccountPath = getUTXOAccountPath({
    accountIndex,
    chain: utxoChain,
    derivationPath: resolvedDerivationPath,
  });
  const path = derivationPathToString(resolvedAccountPath);
  const cacheKey = `${chain}:${path}`;
  const cached = trezorXpubCache.get(cacheKey);
  if (cached) return cached;

  const { success, payload } = await TrezorConnect.getPublicKey({ coin, path, showOnTrezor: true });

  if (!success) {
    throw new SwapKitError({
      errorKey: "wallet_trezor_failed_to_get_public_key",
      info: { chain, error: (payload as { error: string; code?: string }).error || "Unknown error" },
    });
  }

  const info = {
    accountIndex: getUTXOAccountIndexFromPath(resolvedAccountPath),
    chainCode: payload.chainCode,
    depth: payload.depth,
    fingerprint: payload.fingerprint,
    path: payload.serializedPath,
    publicKey: payload.publicKey,
    xpub: normalizeTrezorExtendedPublicKey(payload.xpub, utxoChain),
    xpubSegwit: tryNormalizeTrezorExtendedPublicKey(payload.xpubSegwit, utxoChain),
  };

  trezorXpubCache.set(cacheKey, info);
  return info;
}

export const trezorWallet = createWallet({
  connect: ({ addChain, supportedChains, walletType }) =>
    async function connectTrezor(
      chains: Chain[],
      derivationPath: DerivationPathArray,
      { address }: ConnectTrezorOptions = {},
    ) {
      const [chain] = filterSupportedChains({ chains, supportedChains, walletType });
      if (!chain) {
        throw new SwapKitError({
          errorKey: "wallet_chain_not_supported",
          info: { chain, wallet: WalletOption.TREZOR },
        });
      }

      const TrezorConnect = (await import("@trezor/connect-web")).default;

      const trezorConfig = SKConfig.get("integrations").trezor as Record<string, unknown> | undefined;
      const {
        connectSrc,
        coreMode,
        debug,
        interactionTimeout,
        lazyLoad,
        pendingTransportEvent,
        popup,
        transportReconnect,
        transports,
        ...manifestConfig
      } = trezorConfig ?? {};
      const manifest = {
        ...manifestConfig,
        appName: getTrezorManifestValue(trezorConfig?.appName, DEFAULT_TREZOR_MANIFEST.appName),
        appUrl: getTrezorManifestValue(trezorConfig?.appUrl, getDefaultTrezorAppUrl()),
        email: getTrezorManifestValue(trezorConfig?.email, DEFAULT_TREZOR_MANIFEST.email),
      };
      const isLocalhost =
        typeof globalThis.location !== "undefined" && ["localhost", "127.0.0.1"].includes(globalThis.location.hostname);
      const resolvedCoreMode = normalizeTrezorCoreMode(coreMode) ?? DEFAULT_TREZOR_CORE_MODE;
      const resolvedTransports = normalizeTrezorTransports(transports) ?? DEFAULT_TREZOR_TRANSPORTS;

      if (trezorSessionDispose) {
        await trezorSessionDispose;
      }

      if (isLocalhost) {
        await TrezorConnect.dispose();
      }

      await TrezorConnect.init({
        connectSrc: connectSrc as string | undefined,
        coreMode: resolvedCoreMode,
        debug: debug as boolean | undefined,
        interactionTimeout: interactionTimeout as number | undefined,
        lazyLoad: (lazyLoad as boolean | undefined) ?? false,
        manifest,
        pendingTransportEvent: pendingTransportEvent as boolean | undefined,
        popup: (popup as boolean | undefined) ?? true,
        transportReconnect: transportReconnect as boolean | undefined,
        transports: resolvedTransports,
      });

      const wallet = await getTrezorWallet({ address, chain, derivationPath });

      addChain({ ...wallet, chain, disconnect: disconnectTrezorSession, walletType });

      return true;
    },
  getExtendedPublicKey: getTrezorExtendedPublicKey,
  name: "connectTrezor",
  signingSupport: {
    [Chain.Arbitrum]: { direct: true, typedData: true },
    [Chain.Arc]: { direct: true, typedData: true },
    [Chain.Aurora]: { direct: true, typedData: true },
    [Chain.Avalanche]: { direct: true, typedData: true },
    [Chain.Base]: { direct: true, typedData: true },
    [Chain.Berachain]: { direct: true, typedData: true },
    [Chain.BinanceSmartChain]: { direct: true, typedData: true },
    [Chain.Bitcoin]: { direct: true, message: true },
    [Chain.BitcoinCash]: { direct: true, message: true },
    [Chain.Cardano]: { direct: true },
    [Chain.Dash]: { direct: true, message: true },
    [Chain.Ethereum]: { direct: true, typedData: true },
    [Chain.Gnosis]: { direct: true, typedData: true },
    [Chain.Dogecoin]: { direct: true, message: true },
    [Chain.Hype]: { direct: true },
    [Chain.Hyperevm]: { direct: true, typedData: true },
    [Chain.Litecoin]: { direct: true, message: true },
    [Chain.Monad]: { direct: true, typedData: true },
    [Chain.Optimism]: { direct: true, typedData: true },
    [Chain.Polygon]: { direct: true, typedData: true },
    [Chain.Ripple]: { direct: true },
    [Chain.Robinhood]: { direct: true, typedData: true },
    [Chain.Solana]: { direct: true },
    [Chain.Stellar]: { direct: true },
    [Chain.Tron]: { direct: true },
    [Chain.XLayer]: { direct: true, typedData: true },
    [Chain.Zcash]: { direct: true },
  },
  supportedChains: [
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
    Chain.Dash,
    Chain.Dogecoin,
    Chain.Ethereum,
    Chain.Gnosis,
    Chain.Hype,
    Chain.Hyperevm,
    Chain.Litecoin,
    Chain.Monad,
    Chain.Optimism,
    Chain.Polygon,
    Chain.Ripple,
    Chain.Robinhood,
    Chain.Solana,
    Chain.Stellar,
    Chain.Tron,
    Chain.XLayer,
    Chain.Zcash,
  ],
  walletType: WalletOption.TREZOR,
});

export const TREZOR_SUPPORTED_CHAINS = getWalletSupportedChains(trezorWallet);
