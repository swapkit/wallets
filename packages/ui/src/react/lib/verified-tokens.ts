import type { AssetValue } from "@swapkit/helpers";
import { canonicalAssetIdentifier } from "./asset-aliases";

export function verifiedTokenKey(identifier: string) {
  return canonicalAssetIdentifier(identifier).toLowerCase();
}

type TokenListEntry = { identifier: string; isVerified?: boolean; name?: string };

// Providers name the same token differently (BTC.BTC once came back as "Alpen Bridged Bitcoin"), so the most common name wins.
export function collectVerifiedTokens(lists: readonly { tokens: readonly TokenListEntry[] }[]) {
  const verified = new Set<string>();
  const nameCounts = new Map<string, Map<string, number>>();

  for (const { tokens } of lists) {
    for (const { identifier, isVerified, name } of tokens) {
      if (!isVerified) continue;
      const key = verifiedTokenKey(identifier);
      verified.add(key);
      if (!name) continue;
      const counts = nameCounts.get(key) ?? new Map<string, number>();
      counts.set(name, (counts.get(name) ?? 0) + 1);
      nameCounts.set(key, counts);
    }
  }

  const names = new Map<string, string>();
  for (const [key, counts] of nameCounts) {
    let best: [string, number] | undefined;
    for (const entry of counts) {
      if (!best || entry[1] > best[1]) best = entry;
    }
    if (best) names.set(key, best[0]);
  }

  return { names, verified };
}

export function getTokenName(tokenNames: ReadonlyMap<string, string>, asset: AssetValue) {
  return tokenNames.get(verifiedTokenKey(asset.toString()));
}

export function isVerifiedAsset(verifiedTokens: ReadonlySet<string>, asset: AssetValue) {
  return verifiedTokens.has(verifiedTokenKey(asset.toString()));
}

function matchTier(asset: AssetValue, searchQuery: string, name: string | undefined) {
  if (!searchQuery) return 0;
  const ticker = asset.ticker?.toLowerCase() ?? "";
  const lowerName = name?.toLowerCase() ?? "";
  if (ticker === searchQuery || lowerName === searchQuery) return 0;
  return ticker.startsWith(searchQuery) || lowerName.startsWith(searchQuery) ? 1 : 2;
}

// Verified tokens go first so look-alikes that copy a ticker never bury the real one; match quality orders each group.
export function sortVerifiedFirst(
  assets: AssetValue[],
  verifiedTokens: ReadonlySet<string>,
  searchQuery: string,
  tokenNames?: ReadonlyMap<string, string>,
) {
  if (verifiedTokens.size === 0 && !searchQuery) return assets;

  return assets
    .map((asset) => ({
      asset,
      tier: matchTier(asset, searchQuery, tokenNames?.get(verifiedTokenKey(asset.toString()))),
      verified: isVerifiedAsset(verifiedTokens, asset),
    }))
    .sort((a, b) => Number(b.verified) - Number(a.verified) || a.tier - b.tier)
    .map(({ asset }) => asset);
}
