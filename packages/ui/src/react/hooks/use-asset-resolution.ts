import { AssetValue } from "@swapkit/helpers";
import { useCallback, useMemo } from "react";
import { useApiConfig, useSwapKitQuery, useSwapKitQueryClient } from "../lib/query-client";
import { isListedToken } from "./use-token-search";

export type AssetResolution = "resolved" | "pending" | "unknown";

const ASSET_RESOLUTION_QUERY_KEY = "assetResolution";

function parseAsset(identifier: string) {
  if (!identifier) return null;
  try {
    return AssetValue.from({ asset: identifier });
  } catch {
    return null;
  }
}

// An identifier can come from a link or a host prop, so a token only counts as selected once the API lists it.
export function useAssetResolution(identifier: string, { trusted }: { trusted: boolean }): AssetResolution {
  const apiConfig = useApiConfig();
  const asset = useMemo(() => parseAsset(identifier), [identifier]);
  const needsLookup = !!asset && !asset.isGasAsset && !trusted;

  const { data: isListed, isError } = useSwapKitQuery({
    enabled: needsLookup && apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", extra: { identifier }, tags: { endpoint: "tokenSearch" } },
    queryFn: () => (asset ? isListedToken(asset) : false),
    queryKey: [ASSET_RESOLUTION_QUERY_KEY, apiConfig.key, identifier],
    staleTime: Number.POSITIVE_INFINITY,
  });

  if (!asset) return "unknown";
  // A failed lookup says nothing about the token, so it must not hide a real one.
  if (!needsLookup || isListed || isError) return "resolved";
  return isListed === false ? "unknown" : "pending";
}

export function useMarkAssetResolved() {
  const apiConfig = useApiConfig();
  const queryClient = useSwapKitQueryClient();

  return useCallback(
    (identifier: string) => {
      const queryKey = [ASSET_RESOLUTION_QUERY_KEY, apiConfig.key, identifier];
      // A lookup still in flight for this identifier must not land after the pick and undo it.
      void queryClient.cancelQueries({ exact: true, queryKey });
      queryClient.setQueryData(queryKey, true);
    },
    [apiConfig.key, queryClient],
  );
}
