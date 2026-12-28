import { evmAddressFromSeed, tokenBalance, waitForSuccessfulTransaction } from "../../src/chains/evm";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";

const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

test.use({ funds: TEST_FUNDS["swap/ethereum"], walletName: "bitget" });

test("swaps ETH to USDC on Ethereum with Bitget", { tag: "@funds" }, async ({ widget }) => {
  const owner = await evmAddressFromSeed();
  const usdcBefore = await tokenBalance("ETH", USDC, owner);

  await test.step("open the widget", () =>
    widget.open({ chains: ["ETH"], inputAsset: "ETH.ETH", outputAsset: `ETH.USDC-${USDC.toUpperCase()}` }));

  await test.step("connect Bitget", () => widget.connect("Ethereum"));

  const hash = await test.step("swap 0.002 ETH", () => widget.swap("0.002"));

  await test.step("the transaction succeeds on chain", async () => {
    const receipt = await waitForSuccessfulTransaction("ETH", hash);
    expect(receipt.status).toBe(1);
    expect(receipt.from.toLowerCase()).toBe(owner.toLowerCase());
  });

  await test.step("USDC arrives in the wallet", async () => {
    await expect
      .poll(() => tokenBalance("ETH", USDC, owner), { intervals: [10_000], timeout: 5 * 60_000 })
      .toBeGreaterThan(usdcBefore);
  });
});
