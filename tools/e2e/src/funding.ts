import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";
import { formatUnits, parseEther, parseUnits } from "ethers";
import { aleoAddressFromSeed, publicBalance, reportBroadcasts, usdcxBalance } from "./chains/aleo";
import { dogeAddressFromSeed, dogeBalance } from "./chains/dogecoin";
import { evmAddressFromSeed, evmProvider } from "./chains/evm";
import { nearAddressFromSeed, nearBalance } from "./chains/near";
import { assertMaySpend } from "./spending";
import { unshield } from "./ui/unshield";
import type { Widget } from "./ui/widget";

const SELL_AVAX = process.env.E2E_SELL_AVAX ?? "0.3";
const SESSION_KEYS = /^(swapkit-transaction-history$|sk-aleo-)/;

const nativeBalance = async (chain: string) => evmProvider(chain).getBalance(await evmAddressFromSeed());

// Read from the network. The widget can buy the assets with a `buyOn` chain with AVAX; the rest must already be there
export const ASSETS = {
  "ALEO.ALEO": { balance: async () => publicBalance(await aleoAddressFromSeed()), buyOn: "Aleo", decimals: 6 },
  "ALEO.USDCX-usdcx_stablecoin.aleo": {
    balance: async () => usdcxBalance(await aleoAddressFromSeed()),
    buyOn: "Aleo",
    decimals: 6,
  },
  "AVAX.AVAX": { balance: () => nativeBalance("AVAX"), buyOn: "", decimals: 18 },
  "DOGE.DOGE": { balance: async () => dogeBalance(await dogeAddressFromSeed()), buyOn: "", decimals: 8 },
  "ETH.ETH": { balance: () => nativeBalance("ETH"), buyOn: "", decimals: 18 },
  "NEAR.NEAR": { balance: async () => nearBalance(await nearAddressFromSeed()), buyOn: "NEAR", decimals: 24 },
};

export type Asset = keyof typeof ASSETS;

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

// Leaves the test wallet with at least `amount` of an asset. Nothing to do if it already holds it; otherwise the widget
// buys it, or the test is skipped when the suite cannot buy that asset
export async function ensureFunds(
  asset: Asset,
  amount: string,
  withWidget: (buy: (widget: Widget) => Promise<void>) => Promise<void>,
) {
  assertMaySpend();
  const { balance, buyOn, decimals } = ASSETS[asset];
  const needed = parseUnits(amount, decimals);
  const held = await balance();
  if (held >= needed) return;

  test
    .info()
    .skip(!buyOn, `The test wallet holds ${formatUnits(held, decimals)} ${asset} and this test needs ${amount}`);
  const avax = await nativeBalance("AVAX");
  // Leaves some for gas
  test
    .info()
    .skip(
      avax < parseEther(SELL_AVAX) + parseEther("0.01"),
      `The test wallet holds ${formatUnits(avax, 18)} AVAX, not enough to buy ${asset}`,
    );
  await withWidget((widget) => buyWithAvax(widget, asset, needed, balance, buyOn));
}

async function buyWithAvax(
  widget: Widget,
  asset: Asset,
  needed: bigint,
  balance: () => Promise<bigint>,
  chainName: string,
) {
  const session = purchaseSession(asset);
  const purchase = async () =>
    (await widget.storedTransactions()).find(({ buyAsset, status }) => buyAsset === asset && status !== "failed");

  await session.restore(widget);
  // The tracker only looks for shielded deliveries while the wallet is connected, so it waits until then
  await widget.page.route(/\/track$/, (route) => route.abort());
  await widget.open({
    chains: ["AVAX", asset.split(".")[0] ?? ""],
    inputAsset: "AVAX.AVAX",
    modes: ["swap", "wallet"],
    outputAsset: asset,
  });
  reportBroadcasts(widget);
  await widget.connect("Avalanche", chainName);
  await widget.page.unroute(/\/track$/);

  if (!(await purchase())) {
    if (existsSync(session.buying))
      throw new Error(`An earlier purchase was confirmed but never recorded. Check it, then delete ${session.buying}`);
    await test.step(`buy ${asset} with ${SELL_AVAX} AVAX`, () =>
      widget.swap(SELL_AVAX, () => session.write(session.buying, new Date().toISOString())));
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
