import { Chain, SwapKitError, type WalletOption } from "@swapkit/helpers";
import type { TronSigner, TronTransaction } from "@swapkit/toolboxes/tron";

export type TronWebSigner = { trx: { sign: (transaction: any) => Promise<any> } };

export function createTronSigner({
  address,
  tronWeb,
  wallet,
  walletName,
}: {
  address: string;
  tronWeb: TronWebSigner;
  wallet: WalletOption;
  walletName: string;
}): TronSigner {
  function failed(error: string) {
    return new SwapKitError("core_transaction_failed", { chain: Chain.Tron, error, wallet });
  }

  return {
    getAddress: () => Promise.resolve(address),
    signTransaction: async (transaction: TronTransaction) => {
      const signed = await tronWeb.trx.sign(structuredClone(transaction));

      if (signed?.txID !== transaction.txID) {
        throw failed(`${walletName} signed a different transaction than the one requested`);
      }
      if (!signed.signature?.length) throw failed(`${walletName} returned no signature`);

      // Wallets may hand back a copy without `visible` and `raw_data_hex`, which the node then cannot read
      return { ...transaction, signature: signed.signature };
    },
  };
}
