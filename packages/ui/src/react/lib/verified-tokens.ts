import { type AssetValue, Chain } from "@swapkit/helpers";
import { canonicalAssetIdentifier } from "./asset-aliases";
import { hasContractAddresses } from "./token-contract";

// Lists can give one contract different tickers (EUROC and EURC). On other chains the suffix can be an issuer with several tokens.
export function verifiedTokenKey(identifier: string) {
  const canonical = canonicalAssetIdentifier(identifier);
  const [chain = ""] = canonical.split(".");
  const suffixStart = canonical.lastIndexOf("-");
  const hasContract = suffixStart > 0 && hasContractAddresses(chain);
  const key = hasContract ? `${chain}-${canonical.slice(suffixStart + 1)}` : canonical;
  // Solana addresses are case-sensitive
  return chain === Chain.Solana ? key : key.toLowerCase();
}

type TokenListEntry = { identifier: string; isVerified?: boolean; name?: string };

export function collectVerifiedTokens(tokens: readonly TokenListEntry[]) {
  const verified = new Set<string>();
  const names = new Map<string, string>();

  for (const { identifier, isVerified, name } of tokens) {
    if (!isVerified) continue;
    const key = verifiedTokenKey(identifier);
    verified.add(key);
    if (name) names.set(key, name);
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
