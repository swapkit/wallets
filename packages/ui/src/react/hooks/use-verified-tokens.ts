import { SwapKitApi } from "@swapkit/helpers";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";
import { collectVerifiedTokens } from "../lib/verified-tokens";

type VerifiedTokens = { names: ReadonlyMap<string, string>; verified: ReadonlySet<string> };

const NO_VERIFIED_TOKENS: VerifiedTokens = { names: new Map(), verified: new Set() };

async function fetchVerifiedTokens(): Promise<VerifiedTokens> {
  const { tokens } = await SwapKitApi.getCombinedTokenList({ isVerified: true });
  return collectVerifiedTokens(tokens);
}

export function useVerifiedTokens() {
  const apiConfig = useApiConfig();

  const { data, isLoading } = useSwapKitQuery({
    enabled: apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", tags: { endpoint: "verifiedTokens" } },
    queryFn: fetchVerifiedTokens,
    queryKey: ["verifiedTokens", apiConfig.key],
    staleTime: 60 * 60 * 1000,
  });

  return { ...(data ?? NO_VERIFIED_TOKENS), isLoading };
}
