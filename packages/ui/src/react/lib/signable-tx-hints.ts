import { Chain, WalletOption } from "@swapkit/helpers";

// The Ledger Zcash app can't sign a memo
export function getSignableTxHints(sellChain: Chain | undefined, walletType: string | undefined) {
  return sellChain === Chain.Zcash && walletType === WalletOption.LEDGER ? ["simpleTransfer"] : undefined;
}
