"use client";

import type { WalletOption } from "@swapkit/helpers";
import { cn } from "../../../lib/utils";
import type { DiscoveredWalletInfo } from "../../types";
import { getWalletLogoUrl } from "../config";

export function WalletIcon({
  wallet,
  className = "",
  eip6963Info,
}: {
  wallet: WalletOption;
  className?: string;
  eip6963Info?: DiscoveredWalletInfo | null;
}) {
  const iconUrl = eip6963Info?.icon || getWalletLogoUrl(wallet);
  const altText = eip6963Info?.name || wallet;

  return (
    <img
      alt={altText}
      className={cn("sk-ui-inline-block sk-ui-size-5 sk-ui-object-contain", className)}
      src={iconUrl}
    />
  );
}
