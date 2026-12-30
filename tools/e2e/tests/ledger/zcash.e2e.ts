import { Chain } from "@swapkit/helpers";
import { parseUnits } from "ethers";
import { addressAtPath, testWalletAddress } from "../../src/chains/addresses";
import { networkTransaction, readPsbt } from "../../src/chains/zcash";
import { expect, test } from "../../src/fixtures";
import { requireBalance } from "../../src/funding";
import { keepText, reportTransaction } from "../../src/links";
import { TEST_FUNDS } from "../../src/needed-funds";
import { BalanceLog } from "../../src/ui/balance-log";
import { watchBroadcasts } from "../../src/ui/broadcasts";
import { History } from "../../src/ui/history";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";
import type { Widget } from "../../src/ui/widget";
import type { LedgerDevice } from "../../src/wallets/ledger";
import type { DeviceReview } from "../../src/wallets/ledger-review";

const SEND_AMOUNT = "0.002";
const SWAP_AMOUNT = "0.005";
const zats = (amount: string) => parseUnits(amount, 8);

type Route = { destinationAddress: string; sellAmount: string; targetAddress: string; tx: string };

test.use({ walletName: "ledger" });

test("a Ledger connects Zcash with its own address and balance", async ({ widget }) => {
  const mode = new WalletMode(widget);
  const balances = new BalanceLog(widget.page);
  await widget.open({
    chains: ["BTC", "ETH", "ZEC"],
    inputAsset: "ZEC.ZEC",
    modes: ["swap", "wallet"],
    outputAsset: "ETH.ETH",
  });
  await widget.connect();
  await mode.openChain("Zcash");
  const address = await mode.shownAddress();
  expect(address).toBe(addressAtPath(Chain.Zcash, "m/44'/133'/0'/0/0", widget.wallet.seedPhrase()));

  const { gas, status } = await balances.of(Chain.Zcash, address);
  expect(status, "status of the balance request").toBe(200);
  await expect.poll(async () => Math.abs((await mode.shownBalance()) - gas)).toBeLessThanOrEqual(gas / 10_000);
  await widget.holdForVideo();
});

test("rejecting a ZEC payment on the Ledger sends nothing", async ({ ledger, widget }) => {
  await requireBalance("ZEC.ZEC", TEST_FUNDS["ledger/send"]["ZEC.ZEC"]);
  const sent = await watchBroadcasts(widget.wallet.context, { refuse: true });
  const send = await prepareSend(widget, ledger);
  await send.requestSignature();
  await ledger.reject();

  await expect(send.screen.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect.soft(send.screen).toContainText("Cancelled in Ledger");
  await expect.soft(send.screen).toContainText("Nothing was sent.");
  await widget.holdForVideo();
  expect(sent).toEqual([]);
});

test("rejecting a ZEC swap on the Ledger sends nothing", async ({ ledger, widget }) => {
  await requireBalance("ZEC.ZEC", TEST_FUNDS["ledger/swap"]["ZEC.ZEC"]);
  const sent = await watchBroadcasts(widget.wallet.context, { refuse: true });
  await prepareSwap(widget, ledger);
  await (await widget.reviewSwap(SWAP_AMOUNT)).click();
  await ledger.reject();

  const notice = widget.page.locator("[data-sonner-toast]").filter({ hasText: /^Swap (rejected|process failed)/ });
  await expect.soft(notice).toHaveText("Swap rejected in your wallet.");
  await widget.holdForVideo();
  expect(sent).toEqual([]);
  expect(await widget.storedTransactions()).toEqual([]);
});

test.describe("sends", () => {
  test.use({ funds: TEST_FUNDS["ledger/send"] });

  test("a Ledger sends ZEC", { tag: "@funds" }, async ({ ledger, widget }) => {
    const sent = await watchBroadcasts(widget.wallet.context, { refuse: false });
    const send = await prepareSend(widget, ledger);
    let approved: DeviceReview | undefined;
    keepReview(ledger, (review) => (approved = review));
    await Promise.all([send.confirm(), ledger.approve()]);
    await widget.holdForVideo();

    const link = (await send.screen.getByRole("link").getAttribute("href")) ?? "";
    reportTransaction(link);
    await keepText("widget-after", (await send.screen.textContent()) ?? "");
    await expectOnNetwork(link.split("/").at(-1) ?? "", approved, sent);
  });
});

test.describe("swaps", () => {
  test.use({ funds: TEST_FUNDS["ledger/swap"] });

  test("a Ledger swaps ZEC for ETH", { tag: "@funds" }, async ({ ledger, widget }) => {
    test.setTimeout(40 * 60_000);
    const sent = await watchBroadcasts(widget.wallet.context, { refuse: false });
    await prepareSwap(widget, ledger);
    let approved: DeviceReview | undefined;
    keepReview(ledger, (review) => (approved = review));
    const hash = await widget.swap(SWAP_AMOUNT, async () =>
      keepText("widget-before", (await widget.page.getByRole("dialog", { name: "Confirm swap" }).textContent()) ?? ""),
    );
    await widget.holdForVideo();
    await expectOnNetwork(hash, approved, sent);

    const history = new History(widget);
    await history.open();
    await expect
      .poll(async () => (await widget.storedTransactions()).find((swap) => swap.hash === hash)?.status, {
        intervals: [5_000],
        timeout: 30 * 60_000,
      })
      .toBe("completed");
    await keepText("widget-after", (await history.row(hash).textContent()) ?? "");
    await widget.holdForVideo();
  });
});

function keepReview(ledger: LedgerDevice, keep: (review: DeviceReview) => void) {
  const { check } = ledger;
  ledger.check = async (review) => {
    await check?.(review);
    keep(review);
  };
}

// To itself, so it only costs the fee
async function prepareSend(widget: Widget, ledger: LedgerDevice) {
  const own = await testWalletAddress(Chain.Zcash);
  await widget.openWalletMode(["ETH", "ZEC"]);
  await widget.connect("Zcash");
  const send = new SendForm(widget);
  expect(await send.open("Zcash")).toBe(own);
  await send.fill({ amount: SEND_AMOUNT, recipient: own });
  await expect(await send.settledButton()).toHaveText("Review");

  ledger.check = async ({ fee, outputs }) => {
    const shown = await send.shownForSigning();
    await keepText("widget-before", JSON.stringify(shown));
    expect(shown).toMatchObject({ amount: SEND_AMOUNT, recipient: own });
    expect(fee, "fee on the Ledger and in the widget").toBe(zats(shown.fee));
    const [payment, ...change] = outputs;
    expect(payment).toEqual({ address: shown.recipient, amount: zats(shown.amount) });
    expect(change.map(({ address }) => address)).toEqual([own]);
  };
  return send;
}

async function prepareSwap(widget: Widget, ledger: LedgerDevice) {
  const own = await testWalletAddress(Chain.Zcash);
  const recipient = await testWalletAddress(Chain.Ethereum);
  let route: Route | undefined;
  widget.page.on("response", async (response) => {
    if (/\/swap$/.test(response.url()) && response.ok()) route = await response.json();
  });
  await widget.open({
    chains: ["ETH", "ZEC"],
    inputAsset: "ZEC.ZEC",
    modes: ["swap", "wallet"],
    outputAsset: "ETH.ETH",
  });
  await widget.connect("Zcash");
  await widget.setRecipient("ETH", recipient);

  ledger.check = async (review) => {
    if (!route) throw new Error("The widget asked for no route");
    await keepText("route", JSON.stringify(route, null, 2));
    expect(route).toMatchObject({ destinationAddress: recipient, sellAmount: SWAP_AMOUNT });
    const { fee, outputs } = readPsbt(route.tx);
    expect(review).toEqual({ fee, outputs });
    const [deposit, ...change] = review.outputs;
    expect(deposit).toEqual({ address: route.targetAddress, amount: zats(SWAP_AMOUNT) });
    expect(change.map(({ address }) => address)).toEqual([own]);
  };
}

// What was approved is what the widget sent, once, and what the network has
async function expectOnNetwork(id: string, approved: DeviceReview | undefined, sent: string[]) {
  const { outputs, raw } = await networkTransaction(id);
  await keepText("network-transaction", raw);
  expect(outputs).toEqual(approved?.outputs);
  expect(sent).toHaveLength(1);
  expect(sent[0]?.toLowerCase()).toContain(raw);
}
