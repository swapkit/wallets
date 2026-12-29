import { test } from "@playwright/test";
import { formatUnits, parseUnits } from "ethers";
import { requireApi } from "./api";
import { assetBalance } from "./balances";
import { assertMaySpend } from "./spending";

const DECIMALS = { "AVAX.AVAX": 18, "DOGE.DOGE": 8 };

export type Asset = keyof typeof DECIMALS;

// Skips the test when the test wallet holds less than `amount` of an asset
export async function requireFunds(asset: Asset, amount: string) {
  assertMaySpend();
  await requireApi();
  const held = await assetBalance(asset);
  test
    .info()
    .skip(
      held < parseUnits(amount, DECIMALS[asset]),
      `The test wallet holds ${formatUnits(held, DECIMALS[asset])} ${asset} and this test needs ${amount}`,
    );
}
