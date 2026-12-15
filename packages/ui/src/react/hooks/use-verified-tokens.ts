import { SwapKitApi } from "@swapkit/helpers";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";
import { verifiedTokenKey } from "../lib/verified-tokens";

const NO_VERIFIED_TOKENS: ReadonlySet<string> = new Set();

async function fetchVerifiedTokens() {
  const lists = await SwapKitApi.getTokenLists({ isVerified: true });
  const verified = new Set<string>();

  for (const { tokens } of lists) {
    for (const { identifier, isVerified } of tokens) {
      if (isVerified) verified.add(verifiedTokenKey(identifier));
    }
  }

  return verified as ReadonlySet<string>;
}

export function useVerifiedTokens() {
  const apiConfig = useApiConfig();

  const { data } = useSwapKitQuery({
    enabled: apiConfig.hasAuth && apiConfig.settled,
    meta: { category: "api", tags: { endpoint: "verifiedTokens" } },
    queryFn: fetchVerifiedTokens,
    queryKey: ["verifiedTokens", apiConfig.key],
    staleTime: 60 * 60 * 1000,
  });

  return data ?? NO_VERIFIED_TOKENS;
}
