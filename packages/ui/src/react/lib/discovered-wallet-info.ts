import { WalletOption } from "@swapkit/helpers";
import type { DiscoveredWalletInfo } from "../types";

export function getDiscoveredWalletInfo(
  walletType: WalletOption | null,
  {
    cardanoWalletInfo,
    eip6963WalletInfo,
  }: { cardanoWalletInfo: DiscoveredWalletInfo | null; eip6963WalletInfo: DiscoveredWalletInfo | null },
): DiscoveredWalletInfo | null {
  if (walletType === WalletOption.CIP30) return cardanoWalletInfo;
  if (walletType === WalletOption.EIP6963) return eip6963WalletInfo;
  return null;
}
