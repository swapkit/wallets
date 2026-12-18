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

export function getCategoryEmptyTitle(category: TokenCategory, query: string) {
  const noun = category === "stablecoin" ? "stablecoins" : category === "rwa" ? "real-world assets" : "tokens";
  return `No ${noun} match “${query}”`;
}
