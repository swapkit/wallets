import type { AssetValue, TokenCategory } from "@swapkit/helpers";
import { verifiedTokenKey } from "./verified-tokens";

export const TOKEN_CATEGORY_TABS: { label: string; value: TokenCategory }[] = [
  { label: "All", value: "all" },
  { label: "Crypto", value: "crypto" },
  { label: "Stablecoins", value: "stablecoin" },
  { label: "RWA", value: "rwa" },
];

// Crypto is everything that is not a real-world asset, stablecoins included, as the tokens endpoint defines it.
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
  const key = verifiedTokenKey(asset.toString());
  if (category === "crypto") return !rwaKeys.has(key);
  return (category === "rwa" ? rwaKeys : stablecoinKeys).has(key);
}

export function getCategoryGroupTitle(category: TokenCategory, chainName?: string) {
  const base = category === "stablecoin" ? "Stablecoins" : category === "rwa" ? "Real-world assets" : "Tokens";
  return chainName ? `${base} on ${chainName}` : base;
}

export function getCategoryEmptyTitle(category: TokenCategory, query: string) {
  const noun =
    category === "stablecoin"
      ? "stablecoins"
      : category === "rwa"
        ? "real-world assets"
        : category === "crypto"
          ? "crypto tokens"
          : "tokens";
  return `No ${noun} match “${query}”`;
}
