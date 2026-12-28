import { expect, test } from "../../src/fixtures";
import { TokenSelector, tokenKey } from "../../src/ui/token-selector";
import type { Widget } from "../../src/ui/widget";

const USDC_ON_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const EURC_ON_ETHEREUM = "0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c";
const PEPE_ON_ETHEREUM = "0x6982508145454Ce325dDbE47a25d4ec3d2311933";

const openWidget = (widget: Widget) =>
  widget.open({ chains: ["ETH", "BASE"], inputAsset: "ETH.ETH", outputAsset: `ETH.PEPE-${PEPE_ON_ETHEREUM}` });

for (const { chain, first, query } of [
  { chain: "Base", first: tokenKey("BASE", USDC_ON_BASE), query: "usdc" },
  { chain: undefined, first: tokenKey("ETH", PEPE_ON_ETHEREUM), query: "pepe" },
]) {
  test(`"${query}" on ${chain ?? "all chains"} lists the verified token first and badges no look-alike`, async ({
    widget,
  }) => {
    const selector = new TokenSelector(widget);
    const [verified] = await Promise.all([selector.listed("isVerified=true"), openWidget(widget)]);

    for (const side of ["Pay", "Receive"] as const) {
      await test.step(side, async () => {
        await selector.open(side);
        if (chain) await selector.filterChain(chain);
        await selector.search(query);

        const check = async () => {
          const rows = await selector.read();
          expect(rows[0]).toMatchObject({ key: first, verified: true });
          expect(rows.filter((row) => row.verified !== verified.has(row.key))).toEqual([]);
          const flags = rows.map((row) => row.verified);
          expect(flags, "look-alikes are listed too").toContain(false);
          expect(flags.lastIndexOf(true), "verified tokens come first").toBeLessThan(flags.indexOf(false));
        };
        await expect(check).toPass({ timeout: 15_000 });
        // The search answer can arrive after the tokens the widget already knew, and must not change this
        const settled = Date.now() + 2_000;
        while (Date.now() < settled) await check();
        await selector.close();
      });
    }
  });
}

test("a verified contract keeps its badge when it is listed with an old ticker", async ({ widget }) => {
  const selector = new TokenSelector(widget);
  await openWidget(widget);
  await selector.open("Pay");
  await selector.search("euroc");

  const row = selector.row(EURC_ON_ETHEREUM).filter({ hasText: "EUROC" });
  await expect(row.getByLabel("Verified token")).toBeVisible();
  await row.getByRole("button", { name: / on Ethereum$/ }).click();
  await expect(selector.selected("Pay")).toContainText("EUROC");
});

test("each tab only lists its category, and an empty search offers all tokens", async ({ widget }) => {
  const selector = new TokenSelector(widget);
  const [stablecoins, rwa] = await Promise.all([
    selector.listed("category=stablecoin"),
    selector.listed("category=rwa"),
    openWidget(widget),
  ]);
  await selector.open("Pay");

  for (const { category, name } of [
    { category: stablecoins, name: "Stablecoins" },
    { category: rwa, name: "RWA" },
  ] as const) {
    await selector.tab(name).click();
    await expect(selector.rows.first()).toBeVisible();
    const rows = await selector.read();
    expect(
      rows.filter(({ key }) => !category.has(key)),
      name,
    ).toEqual([]);
  }

  await selector.tab("Stablecoins").click();
  await selector.search("pepe");
  await expect(selector.dialog.getByText("No stablecoins match “pepe”")).toBeVisible();
  await selector.dialog.getByRole("button", { name: "Search all tokens" }).click();
  await expect(selector.row(PEPE_ON_ETHEREUM)).toBeVisible();
});

test("copying or opening the contract shows the listed token and does not select it", async ({ widget }) => {
  const selector = new TokenSelector(widget);
  await widget.wallet.context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openWidget(widget);
  await selector.open("Pay");
  await selector.search("usdc");
  const row = selector.row(USDC_ON_BASE);

  await row.getByRole("button", { name: /copy/i }).click();
  expect(await widget.page.evaluate(() => navigator.clipboard.readText())).toBe(USDC_ON_BASE);

  const explorer = widget.page.waitForEvent("popup");
  await row.getByRole("link").click();
  expect((await explorer).url()).toContain(USDC_ON_BASE);
  await expect(selector.dialog).toBeVisible();

  await row.getByRole("button", { name: / on Base$/ }).click();
  await expect(selector.selected("Pay")).toContainText("USDC");
});
