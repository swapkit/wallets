import { writeFileSync } from "node:fs";
import { evmAddressFromSeed, evmProvider, waitForSuccessfulTransaction } from "../../src/chains/evm";
import { expect, test } from "../../src/fixtures";
import type { TrackerAnswer } from "../../src/tracker";
import { History, readTimeLeft } from "../../src/ui/history";

type Entry = { at: number; estimate?: number | null; line?: string | null; status?: string };

test.use({ funds: { "AVAX.AVAX": "0.32" } });

test("the time left of an own swap appears, goes down and disappears", { tag: "@funds" }, async ({ widget }, info) => {
  test.setTimeout(30 * 60_000);
  const owner = await evmAddressFromSeed();
  const ethBefore = await evmProvider("ETH").getBalance(owner);
  const history = new History(widget);
  const timeline: Entry[] = [];
  let built: Promise<{ providers: string[] }> | undefined;
  widget.page.on("response", async (response) => {
    if (/\/swap$/.test(response.url())) built = response.json();
    if (!response.url().endsWith("/track")) return;
    const entry: Entry = { at: Date.now() };
    timeline.push(entry);
    const { status, transient }: TrackerAnswer = await response.json().catch(() => ({ status: "no answer" }));
    Object.assign(entry, { estimate: transient?.estimatedTimeToComplete ?? null, status });
  });

  await widget.open({ chains: ["AVAX", "ETH"], inputAsset: "AVAX.AVAX", outputAsset: "ETH.ETH" });
  await widget.connect("Avalanche", "Ethereum");
  const hash = await widget.swap("0.3", async () => {
    const route = await built;
    info.skip(route?.providers.join() !== "NEAR", `The best route is ${route?.providers}, not NEAR`);
    expect(route).toMatchObject({ buyAsset: "ETH.ETH", destinationAddress: owner, sourceAddress: owner });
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
        { intervals: [1_000], timeout: 15 * 60_000 },
      )
      .toBe("completed");
  } finally {
    const path = info.outputPath("timeline.json");
    writeFileSync(path, timeline.map((entry) => JSON.stringify(entry)).join("\n"));
    await info.attach("timeline", { contentType: "application/json", path });
  }
  await expect(row).not.toContainText(/Time left|Checking for updates/);

  await test.step("the funds arrive on Ethereum", async () => {
    const receipt = await waitForSuccessfulTransaction("AVAX", hash);
    expect(receipt.status).toBe(1);
    expect(receipt.from).toBe(owner);
    await expect
      .poll(() => evmProvider("ETH").getBalance(owner), { intervals: [10_000], timeout: 5 * 60_000 })
      .toBeGreaterThan(ethBefore);
  });

  const estimatedAt = timeline.find(({ estimate, status }) => status === "pending" && (estimate ?? 0) > 0)?.at;
  info.skip(!estimatedAt, "The swap finished before the tracker gave an estimate");
  const early = timeline.filter(({ at, line }) => line && at < (estimatedAt ?? 0));
  expect(early, "nothing is shown before the first estimate").toEqual([]);
  const shown = timeline.flatMap(({ line }) => readTimeLeft(line ?? "")?.seconds ?? []);
  expect(shown.length, "the time left was visible").toBeGreaterThan(0);
  expect(
    shown.some((seconds, index) => seconds < (shown[index - 1] ?? 0)),
    "it goes down",
  ).toBe(true);
});
