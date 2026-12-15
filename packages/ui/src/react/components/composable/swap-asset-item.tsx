"use client";

import { AssetValue } from "@swapkit/helpers";
import { BadgeCheckIcon, ChevronDownIcon, CircleDashedIcon } from "lucide-react";
import type { Ref } from "react";
import { cn } from "../../../lib/utils";
import { getDisplayContractAddress } from "../../lib/token-contract";
import { truncateMiddle } from "../../lib/truncate";
import { AssetIcon } from "../simple/asset-icon";

type SwapAssetItemProps = {
  asset: string | null | undefined;
  className?: string;
  isVerified?: boolean;
  logoURI?: string;
  name?: string;
  showAddress?: boolean;
  showName?: boolean;
  ref?: Ref<HTMLDivElement>;
};

export function SwapAssetItem({
  asset,
  className,
  isVerified = false,
  logoURI,
  name,
  ref,
  showAddress = false,
  showName = false,
}: SwapAssetItemProps) {
  if (!asset) return null;

  const assetValue = AssetValue.from({ asset });
  const title = (showName && name) || assetValue?.ticker;
  // The icon's chain badge already names the network, so selector rows repeat only what the title hides.
  const subtitle = showName ? (name ? assetValue?.ticker : undefined) : assetValue?.chain;
  const contractAddress = showAddress ? getDisplayContractAddress(assetValue) : undefined;

  return (
    <div className={cn("sk-ui-flex sk-ui-min-w-0 sk-ui-items-center sk-ui-gap-3", className)} ref={ref}>
      <AssetIcon asset={asset} logoURI={logoURI} />

      <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-col sk-ui-items-start">
        <span className="sk-ui-flex sk-ui-max-w-full sk-ui-items-center sk-ui-gap-1">
          <span className="sk-ui-truncate sk-ui-font-medium sk-ui-text-base sk-ui-text-foreground">{title}</span>
          {isVerified && (
            <BadgeCheckIcon
              aria-label="Verified token"
              className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-accent"
              role="img">
              <title>Verified token</title>
            </BadgeCheckIcon>
          )}
        </span>

        {subtitle || contractAddress ? (
          <span className="sk-ui--mt-0.5 sk-ui-max-w-full sk-ui-truncate sk-ui-text-muted-foreground sk-ui-text-sm">
            {subtitle}
            {subtitle && contractAddress ? " · " : null}
            {contractAddress ? (
              <span className="sk-ui-font-mono sk-ui-text-xs">{truncateMiddle(contractAddress)}</span>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function SwapAssetPlaceholder() {
  return (
    <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-items-center sk-ui-gap-3">
      <CircleDashedIcon className="sk-ui-size-10 sk-ui-shrink-0 sk-ui-text-muted-foreground" strokeWidth={1.5} />
      <span className="sk-ui-truncate sk-ui-font-medium sk-ui-text-base sk-ui-text-muted-foreground">Select asset</span>
      <ChevronDownIcon className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-muted-foreground" />
    </div>
  );
}
