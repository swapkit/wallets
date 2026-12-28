import { Chain } from "@swapkit/helpers";
import { assetBalance } from "../../src/balances";
import { testWalletAddress } from "../../src/chains/addresses";
import { waitForSuccessfulTransaction } from "../../src/chains/evm";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";

const USDC = "AVAX.USDC-0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E";

test.use({ funds: TEST_FUNDS["swap/avalanche"], walletName: "bitget" });

test("swaps AVAX to USDC on Avalanche with Bitget", { tag: "@funds" }, async ({ widget }) => {
  const owner = await testWalletAddress(Chain.Avalanche);
  const usdcBefore = await assetBalance(USDC);

  await test.step("open the widget", () =>
    widget.open({ chains: ["AVAX"], inputAsset: "AVAX.AVAX", outputAsset: USDC.toUpperCase() }));

  await test.step("connect Bitget", () => widget.connect("Avalanche"));

  const hash = await test.step("swap 0.2 AVAX", () => widget.swap("0.2"));

  await test.step("the transaction succeeds on chain", async () => {
    const receipt = await waitForSuccessfulTransaction(Chain.Avalanche, hash);
    expect(receipt.status).toBe(1);
    expect(receipt.from.toLowerCase()).toBe(owner.toLowerCase());
  });

  await test.step("USDC arrives in the wallet", async () => {
    await expect
      .poll(() => assetBalance(USDC), { intervals: [10_000], timeout: 5 * 60_000 })
      .toBeGreaterThan(usdcBefore);
  });
});
