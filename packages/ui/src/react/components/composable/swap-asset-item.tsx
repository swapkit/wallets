"use client";

import { AssetValue } from "@swapkit/helpers";
import { BadgeCheckIcon, CheckIcon, ChevronDownIcon, CircleDashedIcon, CopyIcon, ExternalLinkIcon } from "lucide-react";
import type { Ref } from "react";
import { cn } from "../../../lib/utils";
import { useCopyToClipboard } from "../../hooks/use-copy-to-clipboard";
import { getSafeExplorerAddressUrl } from "../../lib/explorer";
import { getDisplayContractAddress } from "../../lib/token-contract";
import { truncateMiddle } from "../../lib/truncate";
import { AssetIcon } from "../simple/asset-icon";
import { FOCUS_RING } from "../ui/focus-ring";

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
              <>
                <span className="sk-ui-font-mono sk-ui-text-xs">{truncateMiddle(contractAddress)}</span>
                <ContractAddressActions address={contractAddress} chain={assetValue.chain} />
              </>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const ADDRESS_ACTION_CLASS = cn(
  "sk-ui-pointer-events-auto sk-ui-relative sk-ui-z-10 sk-ui-inline-flex sk-ui-cursor-pointer sk-ui-items-center sk-ui-rounded-sm sk-ui-border-0 sk-ui-bg-transparent sk-ui-p-0.5 sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
  FOCUS_RING,
);

// pointer-events-auto lifts these above the row's full-size select button.
function ContractAddressActions({ address, chain }: { address: string; chain: AssetValue["chain"] }) {
  const { copied, copy } = useCopyToClipboard(address, { errorMessage: "Failed to copy address" });
  const explorerUrl = getSafeExplorerAddressUrl(chain, address);

  return (
    <span className="sk-ui-ml-1 sk-ui-inline-flex sk-ui-items-center sk-ui-gap-0.5 sk-ui-align-middle">
      <button
        aria-label={copied ? "Contract address copied" : `Copy contract address ${address}`}
        className={ADDRESS_ACTION_CLASS}
        onClick={copy}
        title={copied ? "Copied" : address}
        type="button">
        {copied ? (
          <CheckIcon aria-hidden="true" className="sk-ui-size-3.5 sk-ui-text-success-foreground" />
        ) : (
          <CopyIcon aria-hidden="true" className="sk-ui-size-3.5" />
        )}
      </button>

      {explorerUrl ? (
        <a
          aria-label="View contract on block explorer"
          className={ADDRESS_ACTION_CLASS}
          href={explorerUrl}
          rel="noopener noreferrer"
          target="_blank"
          title="View on explorer">
          <ExternalLinkIcon aria-hidden="true" className="sk-ui-size-3.5" />
        </a>
      ) : null}
    </span>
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
