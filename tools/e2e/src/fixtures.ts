import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, test as base, chromium, type Page } from "@playwright/test";
import { type ExtensionName, ensureExtension } from "./extensions";
import { loadSeedPhrase } from "./seed";
import { bitget } from "./wallets/bitget";
import type { WalletDriver } from "./wallets/types";
import { Widget } from "./widget";

const DRIVERS: Partial<Record<ExtensionName, WalletDriver>> = { bitget };

async function getExtensionId(context: BrowserContext) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL(worker.url()).host;
}

export type ExtensionWallet = { context: BrowserContext; driver: WalletDriver; extensionId: string; version: string };

type Options = { walletName: ExtensionName };
type Fixtures = { wallet: ExtensionWallet; widget: Widget };

export const test = base.extend<Fixtures, Options>({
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
        args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
        channel: "chromium",
        headless: !process.env.HEADED,
        proxy: process.env.HTTPS_PROXY ? { bypass: "localhost,127.0.0.1", server: process.env.HTTPS_PROXY } : undefined,
        recordVideo: record ? { dir: videoDir, size: { height: 900, width: 1280 } } : undefined,
        viewport: { height: 900, width: 1280 },
      });

    let context = await launch();
    const extensionId = await getExtensionId(context);
    await driver.importSeed(context, extensionId, await loadSeedPhrase());

    // Extensions only open approval windows reliably after a restart that follows the import.
    // Recording starts here so the seed phrase typed during the import never ends up in a video.
    await context.close();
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
  walletName: ["bitget", { option: true, scope: "worker" }],

  widget: async ({ wallet }, use, testInfo) => {
    const page = await wallet.context.newPage();
    const logs: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning")
        logs.push(`[${message.type()}] ${message.text()}`);
    });

    await use(new Widget(page, wallet));

    if (logs.length > 0) await testInfo.attach("widget-console", { body: logs.join("\n"), contentType: "text/plain" });
  },
});

export { expect } from "@playwright/test";
