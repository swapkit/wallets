import { type Chain, getExplorerAddressUrl } from "@swapkit/helpers";

export function getSafeExplorerAddressUrl(chain: Chain, address?: string) {
  if (!address) return undefined;
  // The helper throws on chains without an explorer; a missing link is better than a broken view.
  try {
    return getExplorerAddressUrl({ address, chain }) || undefined;
  } catch {
    return undefined;
  }
}
