import type { AssetValue, TokenCategory } from "@swapkit/helpers";
import { verifiedTokenKey } from "./verified-tokens";

export const TOKEN_CATEGORY_TABS: { label: string; value: TokenCategory }[] = [
  { label: "All", value: "all" },
  { label: "Stablecoins", value: "stablecoin" },
  { label: "RWA", value: "rwa" },
];

export function matchesTokenCategory({
  asset,
  category,
  rwaKeys,
  stablecoinKeys,
}: {
  asset: AssetValue;
  category: TokenCategory;
  rwaKeys: ReadonlySet<string>;
  stablecoinKeys: ReadonlySet<string>;
}) {
  if (category === "all") return true;
  return (category === "rwa" ? rwaKeys : stablecoinKeys).has(verifiedTokenKey(asset.toString()));
}

export function getCategoryGroupTitle(category: TokenCategory, chainName?: string) {
  const base = category === "stablecoin" ? "Stablecoins" : category === "rwa" ? "Real-world assets" : "Tokens";
  return chainName ? `${base} on ${chainName}` : base;
}

function getCategoryNoun(category: TokenCategory) {
  return category === "stablecoin" ? "stablecoins" : category === "rwa" ? "real-world assets" : "tokens";
}

export function getCategoryEmptyTitle(category: TokenCategory, query: string) {
  return `No ${getCategoryNoun(category)} match “${query}”`;
}

export function getCategoryErrorTitle(category: TokenCategory) {
  return `The list of ${getCategoryNoun(category)} couldn’t be loaded`;
}
