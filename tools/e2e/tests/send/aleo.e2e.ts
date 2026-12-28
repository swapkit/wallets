import { aleoAddressFromSeed, formatAleo, publicBalance, reportBroadcasts } from "../../src/chains/aleo";
import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";
import { TEST_FUNDS } from "../../src/needed-funds";
import { SendForm } from "../../src/ui/send";
import type { Widget } from "../../src/ui/widget";

test.beforeEach(() => needsUnreleased("sdk PR 554"));

const FEE = 5_000n;
const TOKEN_FEE = 6_000n;

async function openSend(widget: Widget) {
  reportBroadcasts(widget);
  await widget.open({ chains: ["ALEO"], inputAsset: "ALEO.ALEO", modes: ["swap", "wallet"], outputAsset: "ALEO.ALEO" });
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

test.describe("ALEO", () => {
  test.use({ funds: TEST_FUNDS["send/aleo"] });

  test("the network accepts a send of the whole balance minus the 0.005 ALEO fee", { tag: "@funds" }, async ({
    widget,
  }) => {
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
});

test.describe("token", () => {
  test.use({ funds: TEST_FUNDS["send/aleo, USDCx"] });

  test("the network accepts a USDCX send for at most 0.006 ALEO", { tag: "@funds" }, async ({ widget }) => {
    const address = await aleoAddressFromSeed();
    const before = await publicBalance(address);
    const { send } = await openSend(widget);
    await send.chooseAsset("USDCX");
    await send.fill({ amount: "0.1", recipient: address });
    await test.step("prove and broadcast", () => send.confirm());
    expect(await chargedFee(address, before), "the real fee fits in the estimate").toBeLessThanOrEqual(TOKEN_FEE);
  });
});
