import { Chain } from "@swapkit/helpers";
import { assetBalance } from "../../src/balances";
import { testWalletAddress } from "../../src/chains/addresses";
import { expect, test } from "../../src/fixtures";
import { reportTransaction } from "../../src/links";
import { TEST_FUNDS } from "../../src/needed-funds";
import { SendForm } from "../../src/ui/send";

const SATS = 100_000_000;

async function shownFee(send: SendForm) {
  const [, fee = ""] = /^([\d.,]+) DOGE/.exec((await send.reviewedFee()) ?? "") ?? [];
  return Math.round(Number(fee.replaceAll(",", "")) * SATS);
}

test.use({ funds: TEST_FUNDS["send/dogecoin"] });

test("a Dogecoin send pays the fee it shows", { tag: "@funds" }, async ({ widget }) => {
  test.setTimeout(20 * 60_000);
  const address = await testWalletAddress(Chain.Dogecoin);
  const before = await assetBalance("DOGE.DOGE");
  await widget.open({ chains: ["DOGE"], inputAsset: "DOGE.DOGE", modes: ["swap", "wallet"], outputAsset: "DOGE.DOGE" });
  await widget.connect("Dogecoin");
  const send = new SendForm(widget);
  expect(await send.open("Dogecoin")).toBe(address);

  // To itself, so the balance only drops by the network fee
  await send.fill({ amount: "1.1", recipient: address });
  const shown = await shownFee(send);
  expect(shown).toBeGreaterThan(0);
  await test.step("sign and broadcast", () => send.confirm());
  reportTransaction((await send.screen.getByRole("link").getAttribute("href")) ?? "");
  await expect
    .poll(async () => before - (await assetBalance("DOGE.DOGE")), { intervals: [10_000], timeout: 15 * 60_000 })
    .toBe(BigInt(shown));
});
