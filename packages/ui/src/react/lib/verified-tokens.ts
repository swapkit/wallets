import type { AssetValue } from "@swapkit/helpers";
import { canonicalAssetIdentifier } from "./asset-aliases";

export function verifiedTokenKey(identifier: string) {
  return canonicalAssetIdentifier(identifier).toLowerCase();
}

export function getTokenName(tokenNames: ReadonlyMap<string, string>, asset: AssetValue) {
  return tokenNames.get(verifiedTokenKey(asset.toString()));
}

export function isVerifiedAsset(verifiedTokens: ReadonlySet<string>, asset: AssetValue) {
  return verifiedTokens.has(verifiedTokenKey(asset.toString()));
}

function matchTier(asset: AssetValue, searchQuery: string) {
  if (!searchQuery) return 0;
  const ticker = asset.ticker?.toLowerCase() ?? "";
  if (ticker === searchQuery) return 0;
  return ticker.startsWith(searchQuery) ? 1 : 2;
}

// Stable sort: within the same match tier verified tokens go first, everything else keeps its order.
export function sortVerifiedFirst(assets: AssetValue[], verifiedTokens: ReadonlySet<string>, searchQuery: string) {
  if (verifiedTokens.size === 0) return assets;

  return assets
    .map((asset) => ({ asset, tier: matchTier(asset, searchQuery), verified: isVerifiedAsset(verifiedTokens, asset) }))
    .sort((a, b) => a.tier - b.tier || Number(b.verified) - Number(a.verified))
    .map(({ asset }) => asset);
}
