import { AssetValue, SwapKitApi } from "@swapkit/helpers";
import { useEffect, useState } from "react";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";

function parseLinkedAsset(identifier: string | null) {
  if (!identifier) return null;
  try {
    return AssetValue.from({ asset: identifier });
  } catch {
    return null;
  }
}

async function isKnownToken(asset: AssetValue) {
  const { tokens } = await SwapKitApi.searchTokens({ chain: asset.chain, query: asset.address || asset.ticker });
  return tokens.some((token) => token.identifier.toLowerCase() === asset.toString().toLowerCase());
}

// A link can name any token, so the one the page opened with is replaced by the fallback unless the API knows it.
export function useLinkedAssetCheck({
  asset,
  enabled,
  fallback,
  setAsset,
}: {
  asset: string;
  enabled: boolean;
  fallback: string;
  setAsset: (asset: string) => void;
}) {
  const apiConfig = useApiConfig();
  const [linked] = useState(() => (enabled && asset !== fallback ? asset : null));
  const parsed = parseLinkedAsset(linked);

  const { data: known } = useSwapKitQuery({
    enabled: Boolean(parsed && !parsed.isGasAsset) && apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", tags: { endpoint: "tokenSearch" } },
    queryFn: () => isKnownToken(parsed as AssetValue),
    queryKey: ["linkedAsset", apiConfig.key, linked],
    staleTime: Number.POSITIVE_INFINITY,
  });

  const isUnknown = Boolean(linked) && (!parsed || known === false);

  useEffect(() => {
    if (isUnknown && asset === linked) setAsset(fallback);
  }, [isUnknown, asset, linked, fallback, setAsset]);
}
