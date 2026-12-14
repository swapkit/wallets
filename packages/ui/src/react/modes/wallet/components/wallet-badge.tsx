"use client";

import type { WalletOption } from "@swapkit/helpers";
import { WalletIcon } from "../../../components/simple/wallet-icon";
import type { DiscoveredWalletInfo } from "../../../types";

export function WalletBadge({
  walletType,
  discoveredInfo,
}: {
  walletType: WalletOption | null;
  discoveredInfo: DiscoveredWalletInfo | null;
}) {
  if (!walletType) return null;

  return <WalletIcon className="sk-ui-size-full sk-ui-rounded-sm" eip6963Info={discoveredInfo} wallet={walletType} />;
}
