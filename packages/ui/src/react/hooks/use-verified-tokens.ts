import { SwapKitApi } from "@swapkit/helpers";
import { useApiConfig, useSwapKitQuery } from "../lib/query-client";
import { verifiedTokenKey } from "../lib/verified-tokens";

type VerifiedTokens = { names: ReadonlyMap<string, string>; verified: ReadonlySet<string> };

const NO_VERIFIED_TOKENS: VerifiedTokens = { names: new Map(), verified: new Set() };

async function fetchVerifiedTokens(): Promise<VerifiedTokens> {
  const lists = await SwapKitApi.getTokenLists({ isVerified: true });
  const verified = new Set<string>();
  const names = new Map<string, string>();

  for (const { tokens } of lists) {
    for (const { identifier, isVerified, name } of tokens) {
      if (!isVerified) continue;
      const key = verifiedTokenKey(identifier);
      verified.add(key);
      if (name) names.set(key, name);
    }
  }

  return { names, verified };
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
