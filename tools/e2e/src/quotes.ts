import { SwapKitApi } from "@swapkit/helpers";
import { requireApi } from "./api";

// The tracker gives no time estimate for swaps of the other providers
const PROVIDERS_WITH_ESTIMATE = /^(CHAINFLIP|NEAR|THORCHAIN)/;

export const hasEstimate = (providers: string[] = []) => providers.some((name) => PROVIDERS_WITH_ESTIMATE.test(name));

// The first of these assets whose best route right now can be tracked with an estimate
export async function findOutputWithEstimate(sellAsset: string, sellAmount: string, outputs: string[]) {
  await requireApi();
  for (const buyAsset of outputs) {
    const { routes } = await SwapKitApi.getSwapQuote({ buyAsset, sellAmount, sellAsset, slippage: 3 }).catch(() => ({
      routes: [],
    }));
    if (hasEstimate(routes[0]?.providers)) return buyAsset;
  }
  return null;
}
