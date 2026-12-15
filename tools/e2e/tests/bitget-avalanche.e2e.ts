import { HDNodeWallet } from "ethers";
import { tokenBalance, waitForSuccessfulTransaction } from "../src/evm";
import { expect, test } from "../src/fixtures";
import { loadSeedPhrase } from "../src/seed";

const USDC = "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E";

test.use({ walletName: "bitget" });

test("swaps AVAX to USDC on Avalanche with Bitget", async ({ widget }) => {
  const owner = HDNodeWallet.fromPhrase(await loadSeedPhrase()).address;
  const usdcBefore = await tokenBalance("AVAX", USDC, owner);

  await test.step("open the widget", () =>
    widget.open({
      chains: ["AVAX"],
      inputAsset: "AVAX.AVAX",
      outputAsset: `AVAX.USDC-${USDC.toUpperCase()}`,
      wallets: ["BITGET"],
    }));

  await test.step("connect Bitget", () => widget.connect("Avalanche"));

  const hash = await test.step("swap 0.2 AVAX", () => widget.swap("0.2"));
  test.info().annotations.push({ description: `https://snowtrace.io/tx/${hash}`, type: "transaction" });

  await test.step("the transaction succeeds on chain", async () => {
    const receipt = await waitForSuccessfulTransaction("AVAX", hash);
    expect(receipt.status).toBe(1);
    expect(receipt.from.toLowerCase()).toBe(owner.toLowerCase());
  });

  await test.step("USDC arrives in the wallet", async () => {
    await expect
      .poll(() => tokenBalance("AVAX", USDC, owner), { intervals: [10_000], timeout: 5 * 60_000 })
      .toBeGreaterThan(usdcBefore);
  });
});
