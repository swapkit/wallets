import { aleoAddressFromSeed, formatAleo, publicBalance, reportBroadcasts, USDCX, usdcxBalance } from "../src/aleo";
import { requireApi } from "../src/env";
import { ensureFunds } from "../src/funding";
import { expect, test } from "../src/keystore-fixtures";
import { SendForm } from "../src/send";
import type { Widget } from "../src/widget";

const FEE = 5_000n;
const TOKEN_FEE = 6_000n;

async function openSend(widget: Widget) {
  await requireApi();
  reportBroadcasts(widget);
  await widget.open({
    chains: ["ALEO"],
    inputAsset: "ALEO.ALEO",
    modes: ["swap", "wallet"],
    outputAsset: "ALEO.ALEO",
    wallets: ["KEYSTORE"],
  });
  await widget.connect("Aleo");
  const send = new SendForm(widget);
  return { address: await send.open("Aleo"), send };
}

// Waits for the balance to move and returns what the network took
async function chargedFee(address: string, before: bigint) {
  await expect.poll(() => publicBalance(address), { intervals: [5_000], timeout: 5 * 60_000 }).toBeLessThan(before);
  const charged = before - (await publicBalance(address));
  test.info().annotations.push({ description: `${formatAleo(charged)} ALEO`, type: "fee charged" });
  return charged;
}

test("the network accepts a send of the whole balance minus the 0.005 ALEO fee", async ({ widget }) => {
  const address = await aleoAddressFromSeed();
  const before = await publicBalance(address);
  const { address: shownAddress, send } = await openSend(widget);
  expect(shownAddress).toBe(address);

  // The widget rounds long balances, so compare them as numbers
  const [, shown = ""] = /Available ([\d.,]+) ALEO/.exec((await send.screen.textContent()) ?? "") ?? [];
  const real = Number(formatAleo(before));
  expect(Math.abs(Number(shown.replaceAll(",", "")) - real), "the widget shows the network's balance").toBeLessThan(
    real / 1_000,
  );

  // To itself, so a run only costs the network fee
  await send.fill({ amount: formatAleo(before - FEE), recipient: address });
  await test.step("prove and broadcast", () => send.confirm());
  await expect(send.screen.getByRole("link")).toHaveAttribute("href", /^https:\/\/aleoscan\.io\/transaction\?id=at1/);
  expect(await chargedFee(address, before), "the real fee fits in the estimate").toBeLessThanOrEqual(FEE);
});

test.describe("token", () => {
  test.describe.configure({ mode: "serial" });

  test("the wallet holds at least 0.1 USDCX", async ({ widget }) => {
    const address = await aleoAddressFromSeed();
    await ensureFunds(widget, { asset: USDCX, balance: () => usdcxBalance(address), needed: 100_000n });
  });

  test("the network accepts a USDCX send for at most 0.006 ALEO", async ({ widget }) => {
    const address = await aleoAddressFromSeed();
    const before = await publicBalance(address);
    const { send } = await openSend(widget);
    await send.chooseAsset("USDCX");
    await send.fill({ amount: "0.1", recipient: address });
    await test.step("prove and broadcast", () => send.confirm());
    expect(await chargedFee(address, before), "the real fee fits in the estimate").toBeLessThanOrEqual(TOKEN_FEE);
  });
});
