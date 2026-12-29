import { test } from "@playwright/test";

// Annotation types the links reporter prints at the end of a run
export const SWAP_LINK = "swap";
export const TRANSACTION_LINK = "transaction";

export function reportSwap({ chainId, hash }: { chainId: string; hash: string }) {
  test
    .info()
    .annotations.push({ description: `https://track.swapkit.dev/?hash=${hash}&chainId=${chainId}`, type: SWAP_LINK });
}

export function reportTransaction(url: string) {
  test.info().annotations.push({ description: url, type: TRANSACTION_LINK });
}
