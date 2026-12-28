import { Chain, SwapKitError } from "@swapkit/helpers";
import type { TronSigner, TronTransaction } from "@swapkit/toolboxes/tron";

import { DEFAULT_TRON_METHODS } from "./constants";
import { chainToChainId } from "./helpers";
import type { Walletconnect } from "./index";

type TronSignReply = { signature?: string[]; txID?: string };

export function createTronSigner({
  address,
  walletconnect,
}: {
  address: string;
  walletconnect: Walletconnect;
}): TronSigner {
  const method = DEFAULT_TRON_METHODS.TRON_SIGN_TRANSACTION;

  function invalidReply(reason: string) {
    return new SwapKitError("wallet_walletconnect_invalid_method", { chain: Chain.Tron, method, reason });
  }

  return {
    getAddress: () => Promise.resolve(address),
    signTransaction: async (transaction: TronTransaction) => {
      const session = walletconnect.session;
      if (!session) throw new SwapKitError("wallet_walletconnect_connection_not_established");

      const isFlatFormat = session.sessionProperties?.tron_method_version === "v1";
      const reply = await walletconnect.client.request<(TronSignReply & { result?: TronSignReply }) | null>({
        chainId: chainToChainId(Chain.Tron),
        request: { method, params: { address, transaction: isFlatFormat ? transaction : { transaction } } },
        topic: session.topic,
      });
      const signed = reply?.result ?? reply;

      if (signed?.txID !== transaction.txID) {
        throw invalidReply("The wallet signed a different transaction than the one requested");
      }
      if (!signed.signature?.length) throw invalidReply("The wallet returned no signature");

      return { ...transaction, signature: signed.signature };
    },
  };
}
