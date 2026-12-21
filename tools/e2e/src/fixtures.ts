import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, test as base, chromium, type Page, type Request } from "@playwright/test";
import { type ExtensionName, ensureExtension } from "./extensions";
import { loadSeedPhrase } from "./seed";
import { bitget } from "./wallets/bitget";
import { okx } from "./wallets/okx";
import { onekey } from "./wallets/onekey";
import type { WalletDriver } from "./wallets/types";
import { Widget } from "./widget";

const DRIVERS: Partial<Record<ExtensionName, WalletDriver>> = { bitget, okx, onekey };

async function getExtensionId(context: BrowserContext) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL(worker.url()).host;
}

export type ExtensionWallet = { context: BrowserContext; driver: WalletDriver; extensionId: string; version: string };

type Fixtures = { wallet: ExtensionWallet; walletName: ExtensionName; widget: Widget };

export const test = base.extend<Fixtures>({
  wallet: async ({ walletName }, use, testInfo) => {
    const driver = DRIVERS[walletName];
    if (!driver) throw new Error(`No driver for ${walletName}`);

    const { path, version } = await ensureExtension(walletName);
    testInfo.annotations.push({ description: `${walletName} ${version}`, type: "extension" });

    // A fresh profile per test, so no state leaks between runs
    const profile = mkdtempSync(join(tmpdir(), `e2e-${walletName}-`));
    const videoDir = testInfo.outputPath("video");
    const launch = (record = false) =>
      chromium.launchPersistentContext(profile, {
        // Headless reports a tiny screen, and wallets that position their popup window against it (OneKey) fail to open it
        args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`, "--screen-info={1920x1080}"],
        channel: "chromium",
        headless: !process.env.HEADED,
        proxy: process.env.HTTPS_PROXY ? { bypass: "localhost,127.0.0.1", server: process.env.HTTPS_PROXY } : undefined,
        recordVideo: record ? { dir: videoDir, size: { height: 900, width: 1280 } } : undefined,
        viewport: { height: 900, width: 1280 },
      });

    let context = await launch();
    const extensionId = await getExtensionId(context);
    // Closing a context screenshots its pages for the failure report: blank them first so no typed seed is kept
    const closeBlank = async () => {
      await Promise.all(
        context.pages().map((page) => page.goto("about:blank").catch(() => page.close().catch(() => {}))),
      );
      await context.close();
    };
    // Trace snapshots and screencast frames would show the pasted seed: nothing is recorded during the import
    await context.tracing.stopChunk().catch(() => {});
    await driver.importSeed(context, extensionId, await loadSeedPhrase()).catch(async (error) => {
      await closeBlank();
      throw error;
    });
    await context.tracing.startChunk().catch(() => {});

    // Extensions only open approval windows reliably after a restart that follows the import.
    // Recording starts here so the seed phrase typed during the import never ends up in a video.
    await closeBlank();
    context = await launch(true);
    const opened: { at: number; page: Page }[] = [];
    context.on("page", (page) => opened.push({ at: Date.now(), page }));
    await getExtensionId(context);
    await driver.unlock(context, extensionId);

    await use({ context, driver, extensionId, version });
    await context.close();
    rmSync(profile, { force: true, recursive: true });

    // Each tab and wallet window is its own video; the timeline lets them be lined up afterwards
    const timeline = await Promise.all(
      opened.map(async ({ at, page }) => ({ at, url: page.url(), video: await page.video()?.path() })),
    );
    mkdirSync(videoDir, { recursive: true });
    writeFileSync(join(videoDir, "timeline.json"), JSON.stringify(timeline, null, 2));
    if (testInfo.status !== testInfo.expectedStatus || process.env.E2E_VIDEO) {
      for (const [index, { video }] of timeline.entries()) {
        if (video) await testInfo.attach(`video-${index}`, { contentType: "video/webm", path: video });
      }
    }
  },
  walletName: ["bitget", { option: true }],

  widget: async ({ wallet }, use, testInfo) => {
    const page = await wallet.context.newPage();
    const logs: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning")
        logs.push(`[${message.type()}] ${message.text()}`);
    });
    page.on("pageerror", (error) => logs.push(`[pageerror] ${error.stack ?? error.message}`));
    if (process.env.E2E_DEBUG) page.on("console", (message) => logs.push(`[${message.type()}] ${message.text()}`));
    const pending = new Set<Request>();
    const isApi = (request: Request) => new URL(request.url()).hostname.endsWith("swapkit.dev");
    page.on("request", (request) => isApi(request) && pending.add(request));
    page.on("requestfailed", (request) => {
      pending.delete(request);
      if (isApi(request))
        logs.push(`[api] ${request.method()} ${request.url()} failed: ${request.failure()?.errorText}`);
    });
    page.on("requestfinished", async (request) => {
      pending.delete(request);
      const status = (await request.response())?.status();
      if (isApi(request) && request.method() !== "GET")
        logs.push(`[api] ${request.method()} ${request.url()} ${status}`);
    });

    await use(new Widget(page, wallet));

    for (const request of pending) logs.push(`[api] ${request.method()} ${request.url()} never answered`);
    if (logs.length === 0) return;
    const path = testInfo.outputPath("widget-console.txt");
    writeFileSync(path, logs.join("\n"));
    await testInfo.attach("widget-console", { contentType: "text/plain", path });
  },
});

export { expect } from "@playwright/test";
