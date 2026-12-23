import { requireApi, widgetAuthHeaders } from "./api";
import { API_URL } from "./env";

const THORCHAIN_API = "https://gateway.liquify.com/chain/thorchain_api/thorchain";

export type TrackerAnswer = { status?: string; transient?: { estimatedTimeToComplete?: number } };

async function track(hash: string): Promise<TrackerAnswer> {
  const response = await fetch(`${API_URL}/track`, {
    body: JSON.stringify({ chainId: "1", hash }),
    headers: { "content-type": "application/json", ...(await widgetAuthHeaders()) },
    method: "POST",
  });
  return response.ok ? response.json() : {};
}

// Somebody else's swap from Ethereum that THORChain is still streaming, with enough time left to outlast a test
export async function findLiveSwap() {
  await requireApi();
  const response = await fetch(`${THORCHAIN_API}/swaps/streaming`);
  if (!response.ok) throw new Error(`The THORChain node answered ${response.status}`);
  const swaps: { source_asset: string; target_asset: string; tx_id: string }[] = await response.json();

  for (const { source_asset, target_asset, tx_id } of swaps) {
    if (!source_asset.startsWith("ETH.")) continue;
    const hash = `0x${tx_id.toLowerCase()}`;
    const { status, transient } = await track(hash);
    if (status === "pending" && (transient?.estimatedTimeToComplete ?? 0) > 120)
      return { buyAsset: target_asset, hash, sellAsset: source_asset };
  }
  return null;
}
