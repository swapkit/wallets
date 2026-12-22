import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";
import { reportBroadcasts, unshield } from "./aleo";
import { requireApi } from "./env";
import type { Widget } from "./widget";

const SELL_AVAX = process.env.E2E_SELL_AVAX ?? "0.3";
const MAX_SPEND_USD = Number(process.env.E2E_MAX_SPEND_USD ?? "3");
const SESSION_KEYS = /^(swapkit-transaction-history$|sk-aleo-)/;

// The widget's own record of a purchase. Without it a second run could not find funds that are already paid for,
// and would buy them again.
function purchaseSession(asset: string) {
  const file = join(homedir(), ".swapkit-e2e", `${asset.toLowerCase()}.json`);
  const buying = `${file}.buying`;
  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  };
  return {
    buying,
    clear: () => rmSync(file, { force: true }),
    async restore({ page }: Widget) {
      if (!existsSync(file)) return;
      await page.addInitScript(
        (entries) => {
          for (const [key, value] of entries) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
        },
        Object.entries(JSON.parse(readFileSync(file, "utf8")) as Record<string, string>),
      );
    },
    async save({ page }: Widget) {
      const entries = await page.evaluate(() => Object.entries(localStorage));
      write(file, JSON.stringify(Object.fromEntries(entries.filter(([key]) => SESSION_KEYS.test(key)))));
    },
    write,
  };
}

// Leaves the wallet with at least `needed` of an Aleo asset: nothing to do if it already has it, otherwise the widget
// buys it with AVAX and unshields it if it arrives as a private record
export async function ensureFunds(
  widget: Widget,
  { asset, balance, needed }: { asset: string; balance: () => Promise<bigint>; needed: bigint },
) {
  if ((await balance()) >= needed) return;

  const session = purchaseSession(asset);
  const purchase = async () =>
    (await widget.storedTransactions()).find(({ buyAsset, status }) => buyAsset === asset && status !== "failed");

  await requireApi();
  await session.restore(widget);
  // The tracker only looks for shielded deliveries while the wallet is connected, so it waits until then
  await widget.page.route(/\/track$/, (route) => route.abort());
  await widget.open({
    chains: ["AVAX", "ALEO"],
    inputAsset: "AVAX.AVAX",
    modes: ["swap", "wallet"],
    outputAsset: asset,
    wallets: ["KEYSTORE"],
  });
  reportBroadcasts(widget);
  await widget.connect("Avalanche", "Aleo");
  await widget.page.unroute(/\/track$/);

  if (!(await purchase())) {
    if (existsSync(session.buying))
      throw new Error(`An earlier purchase was confirmed but never recorded. Check it, then delete ${session.buying}`);
    await test.step(`buy ${asset} with ${SELL_AVAX} AVAX`, () =>
      widget.swap(SELL_AVAX, async (dialog) => {
        const [, usd] = /\$([\d.,]+)/.exec((await dialog.textContent()) ?? "") ?? [];
        const spend = Number(usd?.replaceAll(",", ""));
        if (!(spend > 0 && spend <= MAX_SPEND_USD))
          throw new Error(`Refusing to spend ${usd ? `$${usd}` : "an unknown amount"}; the cap is $${MAX_SPEND_USD}`);
        session.write(session.buying, new Date().toISOString());
      }));
    await session.save(widget);
    rmSync(session.buying, { force: true });
  }

  await test.step("the funds arrive, public or shielded", () =>
    expect
      .poll(
        async () => {
          await session.save(widget);
          const bought = await purchase();
          if (!bought) throw new Error("The swap failed or was refunded");
          return !!bought.shieldedDeliveryHash || (await balance()) >= needed;
        },
        { intervals: [10_000], timeout: 30 * 60_000 },
      )
      .toBe(true));

  if ((await balance()) < needed) {
    try {
      await test.step("unshield them", () => unshield(widget));
    } finally {
      await session.save(widget);
    }
  }
  await expect.poll(balance, { timeout: 120_000 }).toBeGreaterThanOrEqual(needed);
  session.clear();
}
