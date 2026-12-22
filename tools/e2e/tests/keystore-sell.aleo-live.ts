import { HDNodeWallet } from "ethers";
import { aleoAddressFromSeed, publicBalance, reportBroadcasts } from "../src/aleo";
import { requireApi } from "../src/env";
import { evmProvider } from "../src/evm";
import { ensureFunds } from "../src/funding";
import { expect, test } from "../src/keystore-fixtures";
import { loadSeedPhrase } from "../src/seed";

// NEAR has no routes for 40 ALEO or less
const SELL = 70_000_000n;
const FEE = 5_000n;

test.describe.configure({ mode: "serial" });

test("the wallet holds the 70 ALEO to sell", async ({ widget }) => {
  const address = await aleoAddressFromSeed();
  await ensureFunds(widget, { asset: "ALEO.ALEO", balance: () => publicBalance(address), needed: SELL + FEE });
});

test("sells 70 ALEO for AVAX", async ({ widget }) => {
  const address = await aleoAddressFromSeed();
  const owner = HDNodeWallet.fromPhrase(await loadSeedPhrase()).address;
  const aleoBefore = await publicBalance(address);
  const avaxBefore = await evmProvider("AVAX").getBalance(owner);

  await requireApi();
  await widget.open({
    chains: ["AVAX", "ALEO"],
    inputAsset: "ALEO.ALEO",
    modes: ["swap", "wallet"],
    outputAsset: "AVAX.AVAX",
    wallets: ["KEYSTORE"],
  });
  reportBroadcasts(widget);
  await widget.connect("Avalanche", "Aleo");
  await test.step("prove and broadcast", () => widget.swap("70"));

  await expect
    .poll(() => publicBalance(address), { intervals: [5_000], timeout: 5 * 60_000 })
    .toBeLessThanOrEqual(aleoBefore - SELL);
  expect(aleoBefore - SELL - (await publicBalance(address)), "the real fee fits in the estimate").toBeLessThanOrEqual(
    FEE,
  );
  // The provider can take 10 minutes to see the ALEO deposit
  await test.step("AVAX arrives in the wallet", () =>
    expect
      .poll(() => evmProvider("AVAX").getBalance(owner), { intervals: [10_000], timeout: 25 * 60_000 })
      .toBeGreaterThan(avaxBefore));
});
