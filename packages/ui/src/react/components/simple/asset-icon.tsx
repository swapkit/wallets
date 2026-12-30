"use client";

import { AssetValue } from "@swapkit/helpers";
import { useState } from "react";
import { cn } from "../../../lib/utils";
import { needsGasAssetBadge } from "../../lib/chain-catalog";
import { getChainLogoUrl, getTokenLogoUrl } from "../config";

interface AssetIconProps {
  asset: string;
  className?: string;
  logoURI?: string;
  showSmallIcon?: boolean;
}

// Notch for the chain badge, drawn in a 36x36 box so it scales with the icon: badge circle r7 at (31,31) plus a 2px gap.
const BADGE_NOTCH_MASK = `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'><path fill-rule='evenodd' d='M0 0H36V36H0Z M22 31a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z'/></svg>")`;
const BADGE_NOTCH_STYLE = {
  maskImage: BADGE_NOTCH_MASK,
  maskSize: "100% 100%",
  WebkitMaskImage: BADGE_NOTCH_MASK,
  WebkitMaskSize: "100% 100%",
};

function getTickerHue(ticker: string): number {
  return ticker.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) % 360;
}

export function AssetIcon({ asset, className, logoURI, showSmallIcon = true }: AssetIconProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [failedBadgeSrc, setFailedBadgeSrc] = useState<string>();

  if (!asset) return null;

  const assetValue = AssetValue.from({ asset });
  const ticker = assetValue?.ticker || "?";
  const hue = getTickerHue(ticker);
  const src = logoURI ?? getTokenLogoUrl(assetValue?.toString());
  const badgeSrc = getChainLogoUrl(assetValue?.chain);
  const imgError = failedSrc === src;
  const showChainBadge =
    showSmallIcon &&
    failedBadgeSrc !== badgeSrc &&
    (assetValue?.type !== "Native" || needsGasAssetBadge(assetValue.chain, assetValue.ticker));

  const notchStyle = showChainBadge ? BADGE_NOTCH_STYLE : undefined;

  return (
    <div className={cn("sk-ui-relative sk-ui-size-10", className)}>
      {imgError ? (
        <div
          className="sk-ui-size-full sk-ui-rounded-full sk-ui-flex sk-ui-items-center sk-ui-justify-center sk-ui-text-xs sk-ui-font-semibold sk-ui-text-white"
          style={{ backgroundColor: `hsl(${hue} 50% 35%)`, ...notchStyle }}>
          {ticker.slice(0, 3)}
        </div>
      ) : (
        <img
          alt={ticker}
          className="sk-ui-size-full sk-ui-overflow-hidden sk-ui-rounded-full sk-ui-object-contain"
          height={40}
          onError={() => setFailedSrc(src)}
          src={src}
          style={notchStyle}
          width={40}
        />
      )}

      {showChainBadge && (
        <img
          alt={assetValue?.chain}
          className="sk-ui-absolute sk-ui-right-[-5.56%] sk-ui-bottom-[-5.56%] sk-ui-size-[38.89%] sk-ui-rounded-full"
          height={24}
          onError={() => setFailedBadgeSrc(badgeSrc)}
          src={badgeSrc}
          width={24}
        />
      )}
    </div>
  );
}
