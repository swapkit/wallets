import { dogeAddressFromSeed, dogeTransaction, fakeCoin, suggestFeeRate } from "../../src/chains/dogecoin";
import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";
import { reportTransaction } from "../../src/links";
import { TEST_FUNDS } from "../../src/needed-funds";
import { fakeBalances, SendForm } from "../../src/ui/send";

test.beforeEach(() => needsUnreleased("sdk PR 595"));

// sdk PR 595: the lowest Dogecoin fee went from 0.1 to 0.01 DOGE/kB, which is 1,000 sat/byte
const MINIMUM_RATE = 1_000;
const BELOW_MINIMUM_RATE = 100;
const SATS = 100_000_000;
const SOFT_DUST = 0.01 * SATS;

const toSats = (doge: string) => Math.round(Number(doge.replaceAll(",", "")) * SATS);

async function shownFee(send: SendForm) {
  const [, fee = ""] = /^([\d.,]+) DOGE/.exec((await send.reviewedFee()) ?? "") ?? [];
  return toSats(fee);
}

test.describe("simulated", () => {
  test.use({ walletName: "new-keystore" });

  test("the fee follows the 0.01 DOGE/kB minimum and includes change too small to return", async ({ widget }) => {
    await suggestFeeRate(widget, BELOW_MINIMUM_RATE);
    await fakeCoin(widget, 10 * SATS);
    await widget.openWalletMode(["DOGE"]);
    await fakeBalances(widget, "DOGE", [{ decimal: 8, identifier: "DOGE.DOGE", value: "10" }]);
    await widget.connect("Dogecoin");
    const send = new SendForm(widget);
    const self = await send.open("Dogecoin");

    await test.step("a 226-byte send pays 1,000 sat/byte", async () => {
      await send.fill({ amount: "5", recipient: self });
      expect(await shownFee(send)).toBe(226 * MINIMUM_RATE);
    });

    await test.step("0.003 DOGE left over is all fee, because returning it is not worth it", async () => {
      await send.fill({ amount: "9.997" });
      expect(await shownFee(send)).toBe(0.003 * SATS);
    });
  });
});

test.describe("real", () => {
  test.use({ funds: TEST_FUNDS["send/dogecoin"] });

  for (const { amount, rate, title } of [
    { amount: "1", rate: BELOW_MINIMUM_RATE, title: "the network accepts a send at the 0.01 DOGE/kB minimum" },
    { amount: "1.1", rate: undefined, title: "a send at today's estimate pays the fee it shows" },
  ]) {
    test(title, { tag: "@funds" }, async ({ widget }) => {
      const address = await dogeAddressFromSeed();
      if (rate) await suggestFeeRate(widget, rate);
      await widget.open({
        chains: ["DOGE"],
        inputAsset: "DOGE.DOGE",
        modes: ["swap", "wallet"],
        outputAsset: "DOGE.DOGE",
      });
      await widget.connect("Dogecoin");
      const send = new SendForm(widget);
      expect(await send.open("Dogecoin")).toBe(address);

      // To itself, so a run only costs the network fee
      await send.fill({ amount, recipient: address });
      const shown = await shownFee(send);
      await test.step("sign and broadcast", () => send.confirm());

      const href = (await send.screen.getByRole("link").getAttribute("href")) ?? "";
      const [hash = ""] = /[0-9a-f]{64}/.exec(href) ?? [];
      reportTransaction(href);

      const { inputs, outputs, transaction } = await dogeTransaction(hash);
      const paid = transaction.fee / transaction.size;
      test
        .info()
        .annotations.push({ description: `${transaction.fee / SATS} DOGE, ${paid} sat/byte`, type: "fee paid" });

      expect(transaction.fee, "the fee paid is the fee shown").toBe(shown);
      expect(paid).toBeGreaterThanOrEqual(MINIMUM_RATE);
      // Signatures vary by a byte or two per input, so the real size is never exactly the estimated one
      if (rate) expect(paid).toBeLessThan(MINIMUM_RATE * 1.03);
      expect(new Set([...inputs, ...outputs].map(({ recipient }) => recipient))).toEqual(new Set([address]));
      expect(outputs.map(({ value }) => value)).toContain(toSats(amount));
      expect(Math.min(...outputs.map(({ value }) => value))).toBeGreaterThanOrEqual(SOFT_DUST);
    });
  }
});
