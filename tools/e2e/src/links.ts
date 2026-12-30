import { writeFileSync } from "node:fs";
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

// Kept in the report and in the results folder, so what a payment showed can be read afterwards
export async function keepText(name: string, text: string) {
  const path = test.info().outputPath(`${name}.txt`);
  writeFileSync(path, text);
  await test.info().attach(name, { contentType: "text/plain", path });
}
