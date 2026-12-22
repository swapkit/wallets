import { aleoAddressFromSeed, formatAleo, publicBalance, session } from "../src/aleo";
import { requireApi } from "../src/env";
import { expect, test as setup } from "../src/keystore-fixtures";
import type { Widget } from "../src/widget";

// Enough for several runs: a run only spends its network fee
const NEEDED = 50_000n;
const SELL_AVAX = process.env.E2E_ALEO_SELL_AVAX ?? "0.3";
const MAX_SPEND_USD = Number(process.env.E2E_MAX_SPEND_USD ?? "3");

// The session is cleared once the ALEO is usable, so any purchase still in it is money on its way
async function latestPurchase(widget: Widget) {
  const purchases = (await widget.storedTransactions()).filter(({ buyAsset }) => buyAsset === "ALEO.ALEO");
  return purchases.find(({ status }) => status !== "failed");
}

async function buyAleo(widget: Widget) {
  if (session.hasUnrecordedPurchase())
    throw new Error(
      `An earlier purchase was confirmed but never recorded. Check it, then delete ${session.purchaseFile}`,
    );

  await widget.swap(SELL_AVAX, async (dialog) => {
    const [, usd] = /\$([\d.,]+)/.exec((await dialog.textContent()) ?? "") ?? [];
    const spend = Number(usd?.replaceAll(",", ""));
    if (!(spend > 0 && spend <= MAX_SPEND_USD))
      throw new Error(`Refusing to buy ALEO for ${usd ? `$${usd}` : "an unknown price"}; the cap is $${MAX_SPEND_USD}`);
    session.markPurchase();
  });
  await session.save(widget);
  session.clearPurchase();
}

async function unshield(widget: Widget) {
  if (await widget.drawer.isVisible()) await widget.drawer.getByRole("button", { name: "Close" }).click();
  await widget.walletButton.click();
  await widget.drawer.getByRole("button", { exact: true, name: "Aleo" }).click();
  await widget.drawer.getByRole("button", { name: /^Unshield shielded swap deliver/ }).click();

  const dialog = widget.page.getByRole("dialog", { name: "Unshield Aleo" });
  await dialog.getByRole("button", { name: /^(Unshield [\d.]+ ALEO|Resume unshield)$/ }).click({ timeout: 120_000 });
  const outcome = dialog.getByText("Unshield complete").or(dialog.getByText("Unshield needs attention"));
  await expect(outcome).toBeVisible({ timeout: 20 * 60_000 });
  await session.save(widget);
  await expect(dialog, "the widget should complete the unshield").toContainText("Unshield complete");
}

setup("the wallet holds enough public ALEO", async ({ widget }) => {
  const address = await aleoAddressFromSeed();
  const before = await publicBalance(address);
  setup.info().annotations.push({ description: `${formatAleo(before)} ALEO`, type: "balance before" });
  if (before >= NEEDED) return;

  await requireApi();
  await session.restore(widget);
  // The tracker only looks for shielded deliveries while the wallet is connected, so it waits until then
  await widget.page.route(/\/track$/, (route) => route.abort());
  await widget.open({
    chains: ["AVAX", "ALEO"],
    inputAsset: "AVAX.AVAX",
    modes: ["swap", "wallet"],
    outputAsset: "ALEO.ALEO",
    wallets: ["KEYSTORE"],
  });
  await widget.connect("Avalanche", "Aleo");
  await widget.page.unroute(/\/track$/);

  if (!(await latestPurchase(widget))) await setup.step(`buy ALEO with ${SELL_AVAX} AVAX`, () => buyAleo(widget));

  await setup.step("the ALEO arrives, public or shielded", async () => {
    await expect
      .poll(
        async () => {
          await session.save(widget);
          const [latest] = await widget.storedTransactions();
          if (latest?.status === "failed") throw new Error(`The swap ${latest.hash} failed or was refunded`);
          return !!(await latestPurchase(widget))?.shieldedDeliveryHash || (await publicBalance(address)) >= NEEDED;
        },
        { intervals: [10_000], timeout: 30 * 60_000 },
      )
      .toBe(true);
  });

  if ((await publicBalance(address)) < NEEDED) await setup.step("unshield it", () => unshield(widget));
  await expect.poll(() => publicBalance(address), { timeout: 120_000 }).toBeGreaterThanOrEqual(NEEDED);
  session.clear();
});
