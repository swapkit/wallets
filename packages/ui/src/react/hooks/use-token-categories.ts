import { SwapKitApi } from "@swapkit/helpers";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";
import { verifiedTokenKey } from "../lib/verified-tokens";
import { resolveTokenSearchAssets, type TokenSearchAsset } from "./use-token-search";

export type CategoryTokens = { assets: TokenSearchAsset[]; keys: ReadonlySet<string> };

const NO_CATEGORY_TOKENS: CategoryTokens = { assets: [], keys: new Set() };

async function fetchCategoryTokens(category: "rwa" | "stablecoin"): Promise<CategoryTokens> {
  const { tokens } = await SwapKitApi.getCombinedTokenList({ category });
  const assets = resolveTokenSearchAssets(tokens);
  return { assets, keys: new Set(assets.map(({ asset }) => verifiedTokenKey(asset.toString()))) };
}

function useCategoryTokens(category: "rwa" | "stablecoin") {
  const apiConfig = useApiConfig();

  const { data, isLoading, isLoadingError } = useSwapKitQuery({
    enabled: apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", extra: { category }, tags: { endpoint: "categoryTokens" } },
    queryFn: () => fetchCategoryTokens(category),
    queryKey: ["categoryTokens", apiConfig.key, category],
    staleTime: 60 * 60 * 1000,
  });

  return { ...(data ?? NO_CATEGORY_TOKENS), isLoading, isLoadingError };
}

// Both lists are small (hundreds of tokens), so they are fetched up front: the RWA tag needs the RWA set.
export function useTokenCategories() {
  return { rwa: useCategoryTokens("rwa"), stablecoin: useCategoryTokens("stablecoin") };
}
