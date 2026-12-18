import { AssetValue, SwapKitApi } from "@swapkit/helpers";
import { useState } from "react";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";

async function isKnownToken(asset: AssetValue) {
  const { tokens } = await SwapKitApi.searchTokens({ chain: asset.chain, query: asset.address || asset.ticker });
  return tokens.some((token) => token.identifier.toLowerCase() === asset.toString().toLowerCase());
}

function useLinkedAssetConfirmed(identifier: string | undefined) {
  const apiConfig = useApiConfig();
  const [asset] = useState(() => {
    if (!identifier) return undefined;
    try {
      return AssetValue.from({ asset: identifier });
    } catch {
      return null;
    }
  });
  const needsLookup = Boolean(asset && !asset.isGasAsset);

  const { data: known } = useSwapKitQuery({
    enabled: needsLookup && apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", tags: { endpoint: "tokenSearch" } },
    queryFn: () => isKnownToken(asset as AssetValue),
    queryKey: ["linkedAsset", apiConfig.key, identifier],
    staleTime: Number.POSITIVE_INFINITY,
  });

  if (asset === undefined) return true;
  return asset !== null && (!needsLookup || known === true);
}

// A link can name anything, so a linked token only shows as selected once the API confirms it exists.
export function useUnconfirmedLinkedAssets({
  input,
  output,
  syncUrl,
}: {
  input: string;
  output: string;
  syncUrl: boolean;
}) {
  const [linked] = useState(() => (syncUrl ? { input, output } : { input: undefined, output: undefined }));
  const inputConfirmed = useLinkedAssetConfirmed(linked.input);
  const outputConfirmed = useLinkedAssetConfirmed(linked.output);

  const unconfirmed = new Set<string>();
  if (linked.input && !inputConfirmed) unconfirmed.add(linked.input);
  if (linked.output && !outputConfirmed) unconfirmed.add(linked.output);
  return unconfirmed;
}
