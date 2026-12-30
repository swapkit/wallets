"use client";

import type { AssetValue } from "@swapkit/helpers";
import { BadgeCheckIcon, ExternalLinkIcon } from "lucide-react";
import { cn, formatCurrency } from "../../../lib/utils";
import { getChainName } from "../../lib/chain-catalog";
import { getSafeExplorerAddressUrl } from "../../lib/explorer";
import { formatTokenAmountExact } from "../../lib/format-token-amount-exact";
import { getDisplayContractAddress } from "../../lib/token-contract";
import { CopyAddressButton } from "../../modes/wallet/components/copy-address-button";
import { MediaRow } from "../../modes/wallet/components/drawer-rows";
import { AssetIcon } from "../simple/asset-icon";
import { FOCUS_RING } from "../ui/focus-ring";

export function TokenSelectRow({
  asset,
  isRwa,
  isVerified,
  logoURI,
  name,
  onSelect,
  priceUSD,
}: {
  asset: AssetValue;
  isRwa: boolean;
  isVerified: boolean;
  logoURI: string | undefined;
  name: string | undefined;
  onSelect: (identifier: string) => void;
  priceUSD: number | undefined;
}) {
  const identifier = asset.toString();
  const heldAmount = asset.getValue("number") ?? 0;
  const contractAddress = getDisplayContractAddress(asset);
  const explorerUrl = contractAddress ? getSafeExplorerAddressUrl(asset.chain, contractAddress) : undefined;
  const title = name || asset.ticker;
  const chainName = getChainName(asset.chain);

  return (
    <MediaRow
      amount={heldAmount > 0 ? formatTokenAmountExact(asset) : undefined}
      amountSub={heldAmount > 0 && priceUSD ? formatCurrency(priceUSD * heldAmount) : undefined}
      chevron={false}
      label={`${title} on ${chainName}`}
      media={<AssetIcon asset={identifier} className="sk-ui-size-9 sk-ui-shrink-0" logoURI={logoURI} />}
      onClick={() => onSelect(identifier)}
      sub={`${asset.ticker} · ${chainName}${asset.isGasAsset ? " · Native" : ""}${contractAddress ? " ·" : ""}`}
      subAction={
        contractAddress ? (
          <span className="sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5">
            <CopyAddressButton address={contractAddress} variant="inline" />
            {explorerUrl ? (
              <a
                aria-label="View contract on block explorer"
                className={cn(
                  "sk-ui-inline-flex sk-ui-rounded-sm sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
                  FOCUS_RING,
                )}
                href={explorerUrl}
                rel="noopener noreferrer"
                target="_blank"
                title="View on explorer">
                <ExternalLinkIcon aria-hidden="true" className="sk-ui-size-3" />
              </a>
            ) : null}
          </span>
        ) : undefined
      }
      title={
        <span className="sk-ui-inline-flex sk-ui-max-w-full sk-ui-items-center sk-ui-gap-1.5 sk-ui-align-top">
          <span className="sk-ui-truncate">{title}</span>
          {isVerified && (
            <BadgeCheckIcon
              aria-label="Verified token"
              className="sk-ui-size-3.5 sk-ui-shrink-0 sk-ui-text-accent"
              role="img">
              <title>Verified token</title>
            </BadgeCheckIcon>
          )}
          {isRwa && (
            <span className="sk-ui-shrink-0 sk-ui-rounded sk-ui-border sk-ui-border-border sk-ui-px-1 sk-ui-font-semibold sk-ui-text-[10px] sk-ui-text-muted-foreground sk-ui-leading-[14px] sk-ui-tracking-wide">
              RWA
            </span>
          )}
        </span>
      }
    />
  );
}
