import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type BrowserContext, chromium, type Page, type TestInfo } from "@playwright/test";
import { type ExtensionName, ensureExtension, packagePath } from "../extensions";
import { generateSeedPhrase, hasTestWallet, loadSeedPhrase, NO_WALLET, wrapInKeystore } from "../seed";
import { createTempFolder, removeFolder } from "../temp-folders";
import { bitget } from "./bitget";
import { eternl } from "./eternl";
import { keplr } from "./keplr";
import { createKeystoreDriver } from "./keystore";
import { lace } from "./lace";
import { metamask } from "./metamask";
import { okx } from "./okx";
import { phantom } from "./phantom";
import { tronlink } from "./tronlink";
import { trust } from "./trust";
import type { WalletDriver } from "./types";

const EXTENSION_DRIVERS = { bitget, eternl, keplr, lace, metamask, okx, phantom, tronlink, trust } satisfies Partial<
  Record<ExtensionName, WalletDriver>
>;

type ExtensionWalletName = keyof typeof EXTENSION_DRIVERS;
// "keystore" is the test wallet; "new-keystore" is a wallet nobody has used, created for the test
export type WalletName = ExtensionWalletName | "keystore" | "new-keystore";
export type ConnectedWallet = {
  context: BrowserContext;
  driver: WalletDriver;
  extensionId: string;
  // A function, so printing the wallet never shows it
  seedPhrase: () => string;
};
type LaunchOptions = { newSeed: boolean; testInfo: TestInfo; video: boolean };
type LaunchedWallet = { close: () => Promise<void>; wallet: ConnectedWallet };

const viewport = { height: 900, width: 1280 };

const browserOptions = () => ({
  headless: !process.env.HEADED,
  proxy: process.env.HTTPS_PROXY ? { bypass: "localhost,127.0.0.1", server: process.env.HTTPS_PROXY } : undefined,
  // Recordings are evidence for people, so each step stays on screen long enough to be read
  slowMo: process.env.E2E_VIDEO ? 400 : 0,
});

async function attachVideos(testInfo: TestInfo, videos: (string | undefined)[]) {
  if (testInfo.status === testInfo.expectedStatus && !process.env.E2E_VIDEO) return;
  for (const [index, path] of videos.entries()) {
    if (path) await testInfo.attach(`video-${index}`, { contentType: "video/webm", path });
  }
}

// A browser with the wallet ready to be connected to the widget
export async function launchWallet(name: WalletName, { newSeed, testInfo, video }: LaunchOptions) {
  const isNew = newSeed || name === "new-keystore";
  testInfo.skip(!isNew && !hasTestWallet(), NO_WALLET);
  const seedPhrase = isNew ? generateSeedPhrase() : await loadSeedPhrase();

  if (name in EXTENSION_DRIVERS)
    return launchExtension(name as ExtensionWalletName, seedPhrase, { newSeed, testInfo, video });
  const driver = createKeystoreDriver(() => wrapInKeystore(seedPhrase));
  return launchKeystore(driver, seedPhrase, { newSeed, testInfo, video });
}

// The keystore wallet is part of the widget, so a plain browser is enough
async function launchKeystore(
  driver: WalletDriver,
  seedPhrase: string,
  { testInfo, video }: LaunchOptions,
): Promise<LaunchedWallet> {
  const browser = await chromium.launch(browserOptions());
  const context = await browser.newContext({
    recordVideo: video ? { dir: testInfo.outputPath("video"), size: viewport } : undefined,
    viewport,
  });

  return {
    async close() {
      const videos = context.pages().map((page) => page.video());
      await context.close();
      await browser.close();
      await attachVideos(testInfo, await Promise.all(videos.map((video) => video?.path())));
    },
    wallet: { context, driver, extensionId: "", seedPhrase: () => seedPhrase },
  };
}

async function getExtensionId(context: BrowserContext) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL(worker.url()).host;
}

async function launchExtension(
  name: ExtensionWalletName,
  seedPhrase: string,
  { testInfo, video }: LaunchOptions,
): Promise<LaunchedWallet> {
  testInfo.skip(!existsSync(packagePath(name)), `Run \`bun run extensions:download ${name}\` first`);
  const driver = EXTENSION_DRIVERS[name];
  const { path, version } = ensureExtension(name);
  testInfo.annotations.push({ description: `${name} ${version}`, type: "extension" });

  // A fresh profile per test, so no state leaks between runs
  const profile = createTempFolder(name);
  const removeFolders = () => [path, profile].forEach(removeFolder);
  const videoDir = testInfo.outputPath("video");
  const launch = (record = false) =>
    chromium.launchPersistentContext(profile, {
      ...browserOptions(),
      ...(driver.needsWindow && { headless: false }),
      // Headless reports a tiny screen, and wallets that position their popup window against it fail to open it
      args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`, "--screen-info={1920x1080}"],
      channel: "chromium",
      recordVideo: record ? { dir: videoDir, size: viewport } : undefined,
      viewport,
    });

  let context: BrowserContext | undefined;
  // Closing a context screenshots its pages for the failure report: blank them first so no typed seed is kept
  const closeBlank = async (opened: BrowserContext) => {
    await Promise.all(opened.pages().map((page) => page.goto("about:blank").catch(() => page.close().catch(() => {}))));
    // Closing fails when the recording was stopped and never resumed
    await opened.tracing.startChunk().catch(() => {});
    await opened.close();
  };

  try {
    let importing = await launch();
    context = importing;
    const extensionId = await getExtensionId(importing);
    if (driver.reloadsOnFirstStart) {
      const [worker] = importing.serviceWorkers();
      await worker?.waitForEvent("close", { timeout: 30_000 }).catch(() => {});
      await importing.close();
      importing = await launch();
      context = importing;
    }
    // Trace snapshots and screencast frames would show the pasted seed: nothing is recorded during the import
    await importing.tracing.stopChunk().catch(() => {});
    await driver.importSeed(importing, extensionId, seedPhrase).catch(async (error) => {
      await closeBlank(importing);
      throw error;
    });

    // Extensions only open approval windows reliably after a restart that follows the import.
    // Recording starts here so the seed phrase typed during the import never ends up in a video.
    await closeBlank(importing);
    const ready = await launch(video);
    context = ready;
    const opened: { at: number; page: Page }[] = [];
    ready.on("page", (page) => opened.push({ at: Date.now(), page }));
    await getExtensionId(ready);
    await driver.unlock(ready, extensionId);

    return {
      async close() {
        await ready.close().finally(removeFolders);

        // Each tab and wallet window is its own video; the timeline lets them be lined up afterwards
        const timeline = await Promise.all(
          opened.map(async ({ at, page }) => ({ at, url: page.url(), video: await page.video()?.path() })),
        );
        mkdirSync(videoDir, { recursive: true });
        writeFileSync(join(videoDir, "timeline.json"), JSON.stringify(timeline, null, 2));
        await attachVideos(
          testInfo,
          timeline.map(({ video }) => video),
        );
      },
      wallet: { context: ready, driver, extensionId, seedPhrase: () => seedPhrase },
    };
  } catch (error) {
    await context?.close().catch(() => {});
    removeFolders();
    throw error;
  }
}
