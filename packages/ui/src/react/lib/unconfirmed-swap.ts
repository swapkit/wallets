import { Chain, WalletOption } from "@swapkit/helpers";
import { getSendFailure } from "../modes/wallet/lib/send-errors";

// Some wallets broadcast a Tron transaction themselves when WalletConnect only asks them to sign it.
export function getUnconfirmedSwapMessage({
  chain,
  error,
  walletType,
}: {
  chain?: Chain;
  error: unknown;
  walletType?: string;
}) {
  if (chain !== Chain.Tron || walletType !== WalletOption.WALLETCONNECT) return undefined;

  const { canRetry, text, title } = getSendFailure(error);
  return canRetry ? undefined : `${title}. ${text}`;
}
