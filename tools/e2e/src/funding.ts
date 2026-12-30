import { test } from "@playwright/test";
import { type Chain, getChainConfig } from "@swapkit/helpers";
import { formatUnits, parseUnits } from "ethers";
import { requireApi } from "./api";
import { assetBalance } from "./balances";
import { assertMaySpend } from "./spending";

// The gas asset of a chain, e.g. "AVAX.AVAX"
export type Asset = `${Chain}.${string}`;

export async function requireFunds(asset: Asset, amount: string) {
  assertMaySpend();
  await requireBalance(asset, amount);
}

// Skips the test when the test wallet holds less than `amount` of an asset. For the tests that need it and keep it
export async function requireBalance(asset: Asset, amount: string) {
  await requireApi();
  const decimals = getChainConfig(asset.split(".")[0] as Chain).baseDecimal;
  const held = await assetBalance(asset);
  test
    .info()
    .skip(
      held < parseUnits(amount, decimals),
      `The test wallet holds ${formatUnits(held, decimals)} ${asset} and this test needs ${amount}`,
    );
}
