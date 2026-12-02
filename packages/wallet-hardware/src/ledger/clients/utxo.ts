import type { UserInteractionRequired } from "@ledgerhq/device-management-kit";
import type BitcoinApp from "@ledgerhq/hw-app-btc";
import type { CreateTransactionArg } from "@ledgerhq/hw-app-btc/lib-es/createTransaction";
import type Transport from "@ledgerhq/hw-transport";
import { hex } from "@scure/base";
import { type DerivationPathArray, derivationPathToString, getWalletFormatFor, SwapKitError } from "@swapkit/helpers";
import type { UTXOType } from "@swapkit/toolboxes/utxo";
import type { Transaction } from "@swapkit/utxo-signer";

import {
  LEDGER_USER_INTERACTION_REQUIRED,
  type LedgerJsClientParams,
  normalizeLedgerJsClientParams,
  runLedgerJsOperation,
} from "../helpers/ledgerJsDmkBridge";
import { toBIP137Signature, toMessageHex } from "../helpers/messageSignature";
import { splitOutputsForLegacyApp, withOutputAlignedFinalize } from "./utxo-legacy-outputs";

const nonSegwitLedgerChains = ["bitcoin-cash", "dash", "dogecoin", "zcash"];

type LedgerUTXOChain = "bitcoin-cash" | "bitcoin" | "litecoin" | "dogecoin" | "dash" | "zcash";
type UTXOLedgerParams = LedgerJsClientParams<DerivationPathArray | string>;

// The Bitcoin Cash, Dash, Dogecoin and Litecoin apps are built on lib-app-bitcoin, which checks every output in a
// 100-byte buffer (see utxo-legacy-outputs). Bitcoin signs through app-bitcoin-new, and clients/zcash.ts refuses to sign
// over the legacy Zcash client.
const libAppBitcoinChains: LedgerUTXOChain[] = ["bitcoin-cash", "dash", "dogecoin", "litecoin"];

const ledgerAppNames: Record<LedgerUTXOChain, string> = {
  bitcoin: "Bitcoin",
  "bitcoin-cash": "Bitcoin Cash",
  dash: "Dash",
  dogecoin: "Dogecoin",
  litecoin: "Litecoin",
  zcash: "Zcash",
};

type Params = {
  outputScriptHex: string;
  inputUtxos: UTXOType[];
  btcApp: BitcoinApp;
  derivationPath: string;
  chain: LedgerUTXOChain;
};

type MultiPathParams = Omit<Params, "derivationPath"> & {
  /** Derivation paths for each input - one per input */
  derivationPaths: string[];
};

const signUTXOTransaction = (
  { outputScriptHex, inputUtxos, btcApp, derivationPath, chain }: Params,
  options?: Partial<CreateTransactionArg>,
) => {
  const inputs = inputUtxos.map((item) => {
    const splitTx = btcApp.splitTransaction(
      item.txHex || "",
      !nonSegwitLedgerChains.includes(chain),
      chain === "zcash",
    );

    return [splitTx, item.index, undefined as string | null | undefined, undefined as number | null | undefined] as any;
  });

  // hw-app-btc derives the signing policy from these flags:
  //   additionals ["bech32"] + segwit  → wpkh (native segwit, m/84')
  //   no additionals + segwit         → sh(wpkh) (P2SH-P2WPKH, m/49')
  //   no additionals + !segwit        → pkh (legacy, m/44')
  // They must match the derivation path or the BTC app rejects with 0x6a80.
  const format = getWalletFormatFor(derivationPath);
  const segwit = format !== "legacy";
  const params: CreateTransactionArg = {
    additionals: format === "bech32" ? ["bech32"] : [],
    associatedKeysets: inputs.map(() => derivationPath),
    inputs,
    outputScriptHex,
    segwit,
    useTrustedInputForSegwit: segwit,
  };

  return btcApp.createPaymentTransaction({ ...params, ...options });
};

/**
 * Sign a UTXO transaction with multiple derivation paths.
 * Each input can have its own derivation path for HD wallet multi-address support.
 */
const signUTXOTransactionWithMultiplePaths = (
  { outputScriptHex, inputUtxos, btcApp, derivationPaths, chain }: MultiPathParams,
  options?: Partial<CreateTransactionArg>,
) => {
  if (derivationPaths.length !== inputUtxos.length) {
    throw new SwapKitError("wallet_ledger_invalid_params", {
      message: `Derivation paths count (${derivationPaths.length}) must match inputs count (${inputUtxos.length})`,
    });
  }

  const inputs = inputUtxos.map((item) => {
    const splitTx = btcApp.splitTransaction(
      item.txHex || "",
      !nonSegwitLedgerChains.includes(chain),
      chain === "zcash",
    );

    return [splitTx, item.index, undefined as string | null | undefined, undefined as number | null | undefined] as any;
  });

  // Same policy/path matching rules as signUTXOTransaction; all paths share
  // one account so the first path determines the format.
  const format = getWalletFormatFor(derivationPaths[0] ?? "");
  const segwit = format !== "legacy";
  const params: CreateTransactionArg = {
    additionals: format === "bech32" ? ["bech32"] : [],
    associatedKeysets: derivationPaths,
    inputs,
    outputScriptHex,
    segwit,
    useTrustedInputForSegwit: segwit,
  };

  return btcApp.createPaymentTransaction({ ...params, ...options });
};

const BaseLedgerUTXO = ({
  chain,
  additionalSignParams,
}: {
  chain: LedgerUTXOChain;
  additionalSignParams?: Partial<CreateTransactionArg>;
}) => {
  const usesLibAppBitcoin = libAppBitcoinChains.includes(chain);

  return (paramsOrPath?: UTXOLedgerParams | DerivationPathArray | string, transport?: Transport) => {
    const { derivationPath: derivationPathParam, ...connection } = normalizeLedgerJsClientParams({
      paramsOrPath,
      transport,
    });
    const derivationPath =
      typeof derivationPathParam === "string"
        ? derivationPathParam
        : derivationPathToString(derivationPathParam as DerivationPathArray);
    const format = getWalletFormatFor(derivationPath);

    async function runBtcOperation<Output>({
      operation,
      requiredUserInteraction,
    }: {
      operation: (app: InstanceType<typeof BitcoinApp>) => Promise<Output> | Output;
      requiredUserInteraction?: UserInteractionRequired;
    }) {
      const BitcoinApp = (await import("@ledgerhq/hw-app-btc")).default;
      return runLedgerJsOperation({
        appName: ledgerAppNames[chain],
        connection,
        // A wrapper per operation, so no collected output chunk outlives the operation that sent it.
        createApp: (ledgerTransport) =>
          new BitcoinApp({
            currency: chain,
            transport: usesLibAppBitcoin ? withOutputAlignedFinalize(ledgerTransport, chain) : ledgerTransport,
          }),
        operation,
        requiredUserInteraction,
      });
    }

    // The outputs hw-app-btc streams to the app, checked before any device call so that an output the app cannot
    // buffer fails with a typed error rather than a 0x6a80 from the device.
    async function getOutputScriptHex(tx: Transaction): Promise<string> {
      const [{ splitTransaction }, { serializeTransactionOutputs }] = await Promise.all([
        import("@ledgerhq/hw-app-btc/splitTransaction"),
        import("@ledgerhq/hw-app-btc/serializeTransaction"),
      ]);
      const outputs = serializeTransactionOutputs(splitTransaction(hex.encode(tx.unsignedTx), true));
      if (usesLibAppBitcoin) splitOutputsForLegacyApp(outputs, chain);

      return outputs.toString("hex");
    }

    return {
      connect: async () => {
        await runBtcOperation({ operation: async () => true });
      },
      disconnect: async () => {},
      getAddress: async () => {
        const { toCashAddress } = await import("@swapkit/toolboxes/utxo");
        const { bitcoinAddress: address } = await runBtcOperation({
          operation: (app) => app.getWalletPublicKey(derivationPath, { format }),
        });

        if (!address) {
          throw new SwapKitError("wallet_ledger_get_address_error", {
            message: `Cannot get ${chain} address from ledger derivation path: ${derivationPath}`,
          });
        }

        return chain === "bitcoin-cash" && format === "legacy"
          ? toCashAddress(address).replace(/(bchtest:|bitcoincash:)/, "")
          : address;
      },
      getExtendedPublicKey: async (path = "84'/0'/0'", xpubVersion = 76067358) => {
        return await runBtcOperation({ operation: (app) => app.getWalletXpub({ path, xpubVersion }) });
      },

      // The app hashes the message under its own coin prefix and answers the parity of the recovery id, which
      // BIP-137 encodes as 31 or 32 for a compressed key.
      signMessage: async (message: string) => {
        const { r, s, v } = await runBtcOperation({
          operation: (app) => app.signMessage(derivationPath, toMessageHex(message)),
          requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.SignPersonalMessage,
        });
        return toBIP137Signature({ header: 31 + v, r, s });
      },

      signTransaction: async (tx: Transaction, inputUtxos: UTXOType[]) => {
        const outputScriptHex = await getOutputScriptHex(tx);
        return await runBtcOperation({
          operation: (app) =>
            signUTXOTransaction(
              { btcApp: app, chain, derivationPath, inputUtxos, outputScriptHex },
              additionalSignParams,
            ),
          requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.SignTransaction,
        });
      },

      /**
       * Sign a transaction with multiple derivation paths for HD wallet multi-address support.
       * Each input can be signed with its own derivation path.
       */
      signTransactionWithMultiplePaths: async (tx: Transaction, inputUtxos: UTXOType[], derivationPaths: string[]) => {
        const outputScriptHex = await getOutputScriptHex(tx);
        return await runBtcOperation({
          operation: (app) =>
            signUTXOTransactionWithMultiplePaths(
              { btcApp: app, chain, derivationPaths, inputUtxos, outputScriptHex },
              additionalSignParams,
            ),
          requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.SignTransaction,
        });
      },
    };
  };
};

export const BitcoinLedger = BaseLedgerUTXO({ chain: "bitcoin" });
export const LitecoinLedger = BaseLedgerUTXO({ chain: "litecoin" });

// "abc" makes hw-app-btc sign with BIP143, which SIGHASH_ALL | SIGHASH_FORKID (0x41) requires, and "cashaddr" opens
// the transaction with HASH_INPUT_START P2 0x03 so the app shows the outputs as CashAddr, as the dApp does. Trusted
// inputs (useTrustedInputForSegwit covers every BIP143 transaction) let the app take each amount from a previous
// transaction it hashed itself; without them it warns about unverified inputs once per transaction. Ledger Live signs
// CashAddr recipients the same way, with trusted inputs from app 1.4.0.
export const BitcoinCashLedger = BaseLedgerUTXO({
  additionalSignParams: {
    additionals: ["abc", "cashaddr"],
    segwit: false,
    sigHashType: 0x41,
    useTrustedInputForSegwit: true,
  },
  chain: "bitcoin-cash",
});

export const DogecoinLedger = BaseLedgerUTXO({
  additionalSignParams: { additionals: [], segwit: false, useTrustedInputForSegwit: false },
  chain: "dogecoin",
});

export const DashLedger = BaseLedgerUTXO({
  additionalSignParams: { additionals: [], segwit: false, useTrustedInputForSegwit: false },
  chain: "dash",
});

export const ZcashLedger = BaseLedgerUTXO({
  additionalSignParams: {
    additionals: ["zcash", "sapling"],
    expiryHeight: (() => {
      const buf = Buffer.alloc(4);
      buf.writeUInt32LE(0);
      return buf;
    })(),
    lockTime: 0,
    segwit: false,
    useTrustedInputForSegwit: false,
  },
  chain: "zcash",
});
