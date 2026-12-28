import { assetBalance } from "../../src/balances";
import { reportBroadcasts } from "../../src/chains/aleo";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";

// NEAR has no routes for 40 ALEO or less
const SELL = 70_000_000n;
const FEE = 5_000n;

test.use({ funds: TEST_FUNDS["swap/aleo"] });

test("sells 70 ALEO for AVAX", { tag: "@funds" }, async ({ widget }) => {
  test.setTimeout(45 * 60_000);
  const aleoBefore = await assetBalance("ALEO.ALEO");
  const avaxBefore = await assetBalance("AVAX.AVAX");

  await widget.open({
    chains: ["AVAX", "ALEO"],
    inputAsset: "ALEO.ALEO",
    modes: ["swap", "wallet"],
    outputAsset: "AVAX.AVAX",
  });
  reportBroadcasts(widget);
  await widget.connect("Avalanche", "Aleo");
  await test.step("prove and broadcast", () => widget.swap("70"));

  await expect
    .poll(() => assetBalance("ALEO.ALEO"), { intervals: [5_000], timeout: 5 * 60_000 })
    .toBeLessThanOrEqual(aleoBefore - SELL);
  expect(
    aleoBefore - SELL - (await assetBalance("ALEO.ALEO")),
    "the real fee fits in the estimate",
  ).toBeLessThanOrEqual(FEE);
  // The provider can take 10 minutes to see the ALEO deposit
  await test.step("AVAX arrives in the wallet", () =>
    expect
      .poll(() => assetBalance("AVAX.AVAX"), { intervals: [10_000], timeout: 25 * 60_000 })
      .toBeGreaterThan(avaxBefore));
});
