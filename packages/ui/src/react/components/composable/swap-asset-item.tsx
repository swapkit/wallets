"use client";

import { AssetValue } from "@swapkit/helpers";
import { ChevronDownIcon, CircleDashedIcon } from "lucide-react";
import type { Ref } from "react";
import { cn } from "../../../lib/utils";
import { getDisplayContractAddress } from "../../lib/token-contract";
import { truncateMiddle } from "../../lib/truncate";
import { AssetIcon } from "../simple/asset-icon";

type SwapAssetItemProps = {
  asset: string | null | undefined;
  className?: string;
  logoURI?: string;
  showAddress?: boolean;
  ref?: Ref<HTMLDivElement>;
};

export function SwapAssetItem({ asset, className, logoURI, ref, showAddress = false }: SwapAssetItemProps) {
  if (!asset) return null;

  const assetValue = AssetValue.from({ asset });
  const contractAddress = showAddress ? getDisplayContractAddress(assetValue) : undefined;

  return (
    <div className={cn("sk-ui-flex sk-ui-min-w-0 sk-ui-items-center sk-ui-gap-3", className)} ref={ref}>
      <AssetIcon asset={asset} logoURI={logoURI} />

      <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-col sk-ui-items-start">
        <span className="sk-ui-max-w-full sk-ui-truncate sk-ui-font-medium sk-ui-text-base sk-ui-text-foreground">
          {assetValue?.ticker}
        </span>

        <span className="sk-ui--mt-0.5 sk-ui-text-muted-foreground sk-ui-text-sm">
          {assetValue?.chain}
          {contractAddress ? (
            <span className="sk-ui-font-mono sk-ui-text-xs"> · {truncateMiddle(contractAddress)}</span>
          ) : null}
        </span>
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
