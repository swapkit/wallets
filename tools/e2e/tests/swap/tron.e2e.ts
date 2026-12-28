import { Chain } from "@swapkit/helpers";
import { testWalletAddress } from "../../src/chains/addresses";
import { loseTheBroadcast, readTransaction, sendBeforeTheWidget } from "../../src/chains/tron";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";
import { History } from "../../src/ui/history";
import type { Widget } from "../../src/ui/widget";

const AMOUNT = "40";
const SUN = 1_000_000;

test.use({ funds: TEST_FUNDS["swap/tron"] });

async function connect(widget: Widget) {
  await widget.open({ chains: ["TRON", "ETH"], inputAsset: "TRON.TRX", outputAsset: "ETH.ETH" });
  await widget.connect("Tron", "Ethereum");
}

test("a payment the network already has is shown as sent and tracked", { tag: "@funds" }, async ({ widget }) => {
  const owner = await testWalletAddress(Chain.Tron);
  const broadcasts = await sendBeforeTheWidget(widget);
  const tracked: string[] = [];
  widget.page.on("response", (response) => {
    if (response.ok() && /\/track$/.test(response.url())) tracked.push(response.request().postDataJSON().hash);
  });
  await connect(widget);

  const hash = await widget.swap(AMOUNT);

  await test.step("the node had it already when the widget sent it", () => {
    expect(broadcasts).toHaveLength(1);
    expect(broadcasts[0]?.network).toMatchObject({ result: true, txid: hash });
    expect(broadcasts[0]?.widget).toMatchObject({ code: "DUP_TRANSACTION_ERROR" });
    expect(broadcasts[0]?.transaction.raw_data.contract[0]?.parameter.value).toMatchObject({
      amount: Number(AMOUNT) * SUN,
      owner_address: owner,
    });
  });

  await test.step("it is in a block", async () => {
    const transaction = await readTransaction(hash);
    expect(transaction.id).toBe(hash);
    expect(transaction.blockNumber).toBeGreaterThan(0);
    expect(transaction.result).toBeUndefined();
  });

  await test.step("it is in the history and followed by the tracker", async () => {
    const history = new History(widget);
    await history.open();
    await expect(history.row(hash)).toBeVisible();
    await expect.poll(() => tracked, { timeout: 60_000 }).toContain(hash);
    await widget.holdForVideo();
  });
});

test("a payment that can't be confirmed asks to check the wallet first", { tag: "@funds" }, async ({ widget }) => {
  const lost = await loseTheBroadcast(widget);
  await connect(widget);

  await widget.confirmSwap(AMOUNT);

  await expect(widget.page.getByText(/^We couldn’t confirm the payment/)).toBeVisible({ timeout: 90_000 });
  await expect(widget.page.getByText(/^Swap process failed/)).toHaveCount(0);
  await widget.holdForVideo();
  expect(await widget.storedTransactions()).toEqual([]);
  expect(lost, "the same transaction was sent twice").toEqual([lost[0], lost[0]]);
  expect(await readTransaction(lost[0] ?? ""), "it never reached the network").toEqual({});
});
