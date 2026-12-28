import { writeFileSync } from "node:fs";
import { Chain } from "@swapkit/helpers";
import { testWalletAddress } from "../../src/chains/addresses";
import { waitForSuccessfulTransaction } from "../../src/chains/evm";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";
import { findOutputWithEstimate, hasEstimate } from "../../src/quotes";
import { History, readTimeLeft } from "../../src/ui/history";

const AMOUNT = "0.3";
const CHAIN_NAMES: Record<string, string> = { "DOGE.DOGE": "Dogecoin", "ETH.ETH": "Ethereum", "LTC.LTC": "Litecoin" };

type TrackerAnswer = { status?: string; transient?: { estimatedTimeToComplete?: number } };
type Entry = { at: number; estimate?: number | null; line?: string | null; status?: string };

test.use({ funds: TEST_FUNDS["history/own-swap"] });

test("the time left of an own swap appears, goes down and disappears", { tag: "@funds" }, async ({ widget }, info) => {
  test.setTimeout(35 * 60_000);
  const outputAsset = await findOutputWithEstimate("AVAX.AVAX", AMOUNT, Object.keys(CHAIN_NAMES));
  info.skip(!outputAsset, "No route from Avalanche gives a time estimate right now");
  if (!outputAsset) return;
  const owner = await testWalletAddress(Chain.Avalanche);
  const history = new History(widget);
  const timeline: Entry[] = [];
  let built: Promise<{ destinationAddress: string; providers: string[] }> | undefined;
  widget.page.on("response", async (response) => {
    if (/\/swap$/.test(response.url())) built = response.json();
    if (!response.url().endsWith("/track")) return;
    const entry: Entry = { at: Date.now() };
    timeline.push(entry);
    const { status, transient }: TrackerAnswer = await response.json().catch(() => ({ status: "no answer" }));
    Object.assign(entry, { estimate: transient?.estimatedTimeToComplete ?? null, status });
  });

  await widget.open({ chains: ["AVAX", outputAsset.split(".")[0] ?? ""], inputAsset: "AVAX.AVAX", outputAsset });
  await widget.connect("Avalanche", CHAIN_NAMES[outputAsset] ?? "");
  const receiving = await widget.panel.getByText(/Receiving at \w/).textContent();
  const [start = "", end = ""] =
    receiving
      ?.replace("Receiving at ", "")
      .trim()
      .split(/\.{3}|…/) ?? [];
  const hash = await widget.swap(AMOUNT, async () => {
    const route = await built;
    info.skip(!hasEstimate(route?.providers), `The best route is now ${route?.providers}, which gives no estimate`);
    expect(route).toMatchObject({ buyAsset: outputAsset, sourceAddress: owner });
    expect(end, "the widget shows where the funds go").not.toBe("");
    expect(route?.destinationAddress.startsWith(start) && route.destinationAddress.endsWith(end)).toBe(true);
  });
  await history.open();
  const row = history.row(hash);

  try {
    await expect
      .poll(
        async () => {
          const [line = null] = /Time left: .+|Checking for updates…/.exec((await row.textContent()) ?? "") ?? [];
          const status = (await widget.storedTransactions()).find((swap) => swap.hash === hash)?.status;
          timeline.push({ at: Date.now(), line, status });
          return status;
        },
        { intervals: [1_000], timeout: 25 * 60_000 },
      )
      .toBe("completed");
  } finally {
    const path = info.outputPath("timeline.json");
    writeFileSync(path, timeline.map((entry) => JSON.stringify(entry)).join("\n"));
    await info.attach("timeline", { contentType: "application/json", path });
  }
  await expect(row).not.toContainText(/Time left|Checking for updates/);

  const receipt = await waitForSuccessfulTransaction(Chain.Avalanche, hash);
  expect(receipt.status).toBe(1);
  expect(receipt.from).toBe(owner);

  const estimates = timeline.filter(({ estimate, status }) => status === "pending" && typeof estimate === "number");
  const early = timeline.filter(({ at, line }) => line && at < (estimates[0]?.at ?? Number.POSITIVE_INFINITY));
  expect(early, "nothing is shown before the tracker answers with an estimate").toEqual([]);
  info.skip(!estimates.some(({ estimate }) => (estimate ?? 0) > 0), "The swap finished before there was time left");
  const shown = timeline.flatMap(({ line }) => readTimeLeft(line ?? "")?.seconds ?? []);
  expect(shown.length, "the time left was visible").toBeGreaterThan(0);
  expect(
    shown.some((seconds, index) => seconds < (shown[index - 1] ?? 0)),
    "it goes down",
  ).toBe(true);
});
