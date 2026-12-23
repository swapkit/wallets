import { requireApi, widgetAuthHeaders } from "./api";
import { API_URL } from "./env";

// The tracker gives no time estimate for swaps of the other providers
const PROVIDERS_WITH_ESTIMATE = /^(CHAINFLIP|NEAR|THORCHAIN)/;

export const hasEstimate = (providers: string[] = []) => providers.some((name) => PROVIDERS_WITH_ESTIMATE.test(name));

// The first of these assets whose best route right now can be tracked with an estimate
export async function findOutputWithEstimate(sellAsset: string, sellAmount: string, outputs: string[]) {
  await requireApi();
  for (const buyAsset of outputs) {
    const response = await fetch(`${API_URL}/v3/quote`, {
      body: JSON.stringify({ buyAsset, sellAmount, sellAsset, slippage: 3 }),
      headers: { "content-type": "application/json", ...(await widgetAuthHeaders()) },
      method: "POST",
    });
    const { routes = [] }: { routes?: { providers: string[] }[] } = response.ok ? await response.json() : {};
    if (hasEstimate(routes[0]?.providers)) return buyAsset;
  }
  return null;
}
