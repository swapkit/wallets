import { test } from "@playwright/test";
import { formatUnits, parseEther } from "ethers";
import { requireApi } from "./api";
import { assetBalance } from "./balances";
import { assertMaySpend } from "./spending";

export type Asset = "AVAX.AVAX";

// Skips the test when the test wallet holds less than `amount` of an asset
export async function requireFunds(asset: Asset, amount: string) {
  assertMaySpend();
  await requireApi();
  const held = await assetBalance(asset);
  test
    .info()
    .skip(
      held < parseEther(amount),
      `The test wallet holds ${formatUnits(held, 18)} ${asset} and this test needs ${amount}`,
    );
}
