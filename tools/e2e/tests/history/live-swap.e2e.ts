import { expect, test } from "../../src/fixtures";
import { findLiveSwap, type TrackerAnswer } from "../../src/tracker";
import { History, readTimeLeft } from "../../src/ui/history";

// The wallet is never connected: the history belongs to the browser
test.use({ walletName: "new-keystore" });

const FINISHED = {
  buyAsset: "ZEC.ZEC",
  hash: "0x8933555fca7e8ee8f07d8ba0aea2fd8b3893fc0cd226553bfb38cd52edad784c",
  sellAsset: "ETH.ETH",
};

for (const { modes, title } of [
  { modes: ["swap"], title: "Transaction History" },
  { modes: ["swap", "limit"], title: "Activity" },
]) {
  test(`${title} shows the time left of a swap in progress`, async ({ widget }, info) => {
    const live = await findLiveSwap();
    info.skip(!live, "THORChain has no swap from Ethereum with more than two minutes left right now");
    if (!live) return;
    const history = new History(widget);
    await history.seed([live, FINISHED]);
    const answered = widget.page.waitForResponse(
      (response) => response.url().endsWith("/track") && response.request().postDataJSON().hash === live.hash,
      { timeout: 90_000 },
    );
    await widget.open({ chains: ["ETH", "BTC"], inputAsset: "ETH.ETH", modes, outputAsset: "BTC.BTC" });
    const { transient }: TrackerAnswer = await (await answered).json();
    const finishesAt = Date.now() + (transient?.estimatedTimeToComplete ?? 0) * 1000;

    const expectTimeLeft = async () => {
      await history.open();
      await expect(widget.drawer.getByRole("heading", { name: title })).toBeVisible();
      await expect(history.row(live.hash)).toContainText("Time left: ");
      const shown = readTimeLeft((await history.row(live.hash).textContent()) ?? "");
      const drift = Math.abs((shown?.seconds ?? 0) - (finishesAt - Date.now()) / 1000);
      expect(drift, "it matches what the tracker answered").toBeLessThanOrEqual((shown?.roundedTo ?? 0) / 2 + 5);
    };

    await expectTimeLeft();
    await expect
      .poll(async () => (await widget.storedTransactions()).find(({ hash }) => hash === FINISHED.hash)?.status)
      .toBe("completed");
    await expect(history.row(FINISHED.hash)).not.toContainText(/Time left|Checking for updates/);

    await test.step("it survives a reload while the tracker is down", async () => {
      await widget.page.route(/\/track$/, (route) => route.abort());
      await widget.page.reload();
      await expectTimeLeft();
    });
  });
}
