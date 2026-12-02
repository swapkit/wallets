import type { UserInteractionRequired } from "@ledgerhq/device-management-kit";
import type TronApp from "@ledgerhq/hw-app-trx";
import type Transport from "@ledgerhq/hw-transport";
import {
  type DerivationPathArray,
  derivationPathToString,
  NetworkDerivationPath,
  SwapKitError,
} from "@swapkit/helpers";
import type { TronSignedTransaction, TronSigner, TronTransaction } from "@swapkit/toolboxes/tron";

import {
  LEDGER_USER_INTERACTION_REQUIRED,
  type LedgerJsClientParams,
  normalizeLedgerJsClientParams,
  runLedgerJsOperation,
} from "../helpers/ledgerJsDmkBridge";
import { toMessageHex } from "../helpers/messageSignature";

// The Tron app answers this word to a message request while its "Blind signing" setting is off.
const BLIND_SIGNING_DISABLED_STATUS_WORD = "6a8c";

type TronLedgerParams = LedgerJsClientParams<DerivationPathArray | string>;

export class TronLedgerInterface implements TronSigner {
  readonly derivationPath: string;
  readonly ledgerTimeout = 50000;
  private readonly connection: Omit<TronLedgerParams, "derivationPath">;

  constructor(paramsOrPath?: TronLedgerParams | DerivationPathArray | string, transport?: Transport) {
    const { derivationPath, ...connection } = normalizeLedgerJsClientParams({ paramsOrPath, transport });
    this.derivationPath =
      typeof derivationPath === "string"
        ? derivationPath
        : derivationPathToString(derivationPath || NetworkDerivationPath.TRON);
    this.connection = connection;
  }

  private async runTronOperation<Output>({
    operation,
    requiredUserInteraction,
  }: {
    operation: (app: InstanceType<typeof TronApp>) => Promise<Output>;
    requiredUserInteraction?: UserInteractionRequired;
  }) {
    const TronApp = (await import("@ledgerhq/hw-app-trx")).default;
    return runLedgerJsOperation({
      appName: "Tron",
      connection: this.connection,
      createApp: (ledgerTransport) => new TronApp(ledgerTransport),
      operation,
      requiredUserInteraction,
    });
  }

  checkOrCreateTransportAndLedger = async () => {
    await this.runTronOperation({ operation: async () => true });
  };

  createTransportAndLedger = async () => {
    await this.runTronOperation({ operation: async () => true });
  };

  getAddress = async () => {
    const response = await this.getAddressAndPubKey();
    if (!response) throw new SwapKitError("wallet_ledger_failed_to_get_address");
    return response.address;
  };

  getAddressAndPubKey = async () => {
    const result = await this.runTronOperation({ operation: (app) => app.getAddress(this.derivationPath) });
    if (!result) throw new SwapKitError("wallet_ledger_failed_to_get_address");

    return { address: result.address, publicKey: result.publicKey };
  };

  showAddressAndPubKey = async () => {
    return await this.runTronOperation({
      operation: (app) => app.getAddress(this.derivationPath, true),
      requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.VerifyAddress,
    });
  };

  // TIP-191, as TronWeb signMessageV2: the app hashes the prefix, the byte length and the message.
  signMessage = async (message: string) => {
    try {
      const signature = await this.runTronOperation({
        operation: (app) => app.signPersonalMessage(this.derivationPath, toMessageHex(message)),
        requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.SignPersonalMessage,
      });
      if (!/^[0-9a-f]{130}$/i.test(signature)) throw new SwapKitError("wallet_ledger_invalid_signature");

      const recovery = Number.parseInt(signature.slice(128), 16);
      const v = recovery < 27 ? recovery + 27 : recovery;
      return `0x${signature.slice(0, 128)}${v.toString(16)}`;
    } catch (error) {
      if (error instanceof SwapKitError && error.info?.statusWord === BLIND_SIGNING_DISABLED_STATUS_WORD) {
        throw new SwapKitError(
          {
            errorKey: "wallet_ledger_signing_error",
            info: { message: "Turn on 'Blind signing' in the settings of the Tron app on your Ledger, then try again" },
          },
          error,
        );
      }
      throw error;
    }
  };

  signTransaction = async (transaction: TronTransaction): Promise<TronSignedTransaction> => {
    try {
      const signature = await this.runTronOperation({
        operation: (app) => app.signTransaction(this.derivationPath, transaction.raw_data_hex, []),
        requiredUserInteraction: LEDGER_USER_INTERACTION_REQUIRED.SignTransaction,
      });

      if (!signature) throw new SwapKitError("wallet_ledger_signing_error");
      return { ...transaction, signature: [signature] };
    } catch (error) {
      if (error instanceof SwapKitError) throw error;
      throw new SwapKitError("wallet_ledger_signing_error", { error });
    }
  };
}

export function TronLedger(paramsOrPath?: TronLedgerParams | DerivationPathArray, transport?: Transport) {
  return new TronLedgerInterface(paramsOrPath, transport);
}
