import { Chain, isUserRejectedRequest, SwapKitError } from "@swapkit/helpers";
import type { TronSigner, TronTransaction } from "@swapkit/toolboxes/tron";

import { DEFAULT_TRON_METHODS } from "./constants";
import { chainToChainId } from "./helpers";
import type { Walletconnect } from "./index";

type TronSignReply = { raw_data_hex?: string; signature?: string[]; txID?: string };

const UNKNOWN_METHOD_CODE = 5201;

function toError(error: unknown) {
  if (error instanceof Error) return error;

  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  if (code === UNKNOWN_METHOD_CODE) {
    return new SwapKitError("wallet_walletconnect_chain_not_supported", {
      chain: Chain.Tron,
      message: "Your wallet didn't accept the Tron request, so it wasn't signed.",
    });
  }

  const reason = typeof message === "string" && message ? message : "The wallet returned an error";
  // The Tron toolbox keeps only the message of an error, so the rejection has to be readable in it
  return Object.assign(new Error(isUserRejectedRequest(error) ? `User rejected the request: ${reason}` : reason), {
    code,
  });
}

function isRequestedTransaction({ raw_data_hex, txID }: TronSignReply, transaction: TronTransaction) {
  if (txID) return txID.toLowerCase() === transaction.txID.toLowerCase();
  return raw_data_hex?.toLowerCase() === transaction.raw_data_hex.toLowerCase();
}

export function createTronSigner({
  address,
  walletconnect,
}: {
  address: string;
  walletconnect: Walletconnect;
}): TronSigner {
  function invalidReply(reason: string) {
    return new SwapKitError("wallet_walletconnect_invalid_method", {
      chain: Chain.Tron,
      method: DEFAULT_TRON_METHODS.TRON_SIGN_TRANSACTION,
      reason,
    });
  }

  return {
    getAddress: () => Promise.resolve(address),
    signTransaction: async (transaction: TronTransaction) => {
      const session = walletconnect.session;
      if (!session) throw new SwapKitError("wallet_walletconnect_connection_not_established");

      const isFlatFormat = session.sessionProperties?.tron_method_version === "v1";
      const reply = await walletconnect.client
        .request<(TronSignReply & { result?: TronSignReply }) | null>({
          chainId: chainToChainId(Chain.Tron),
          request: {
            method: DEFAULT_TRON_METHODS.TRON_SIGN_TRANSACTION,
            params: { address, transaction: isFlatFormat ? transaction : { transaction } },
          },
          topic: session.topic,
        })
        .catch((error: unknown) => {
          throw toError(error);
        });

      const signed = reply?.signature ? reply : reply?.result;
      if (!signed?.signature?.length) throw invalidReply("The wallet returned no signature");
      if (!isRequestedTransaction(signed, transaction)) {
        throw invalidReply("The wallet signed a different transaction than the one requested");
      }

      return { ...transaction, signature: signed.signature };
    },
  };
}
