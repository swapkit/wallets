import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, chromium, type Page, type TestInfo } from "@playwright/test";
import { type ExtensionName, ensureExtension, packagePath } from "../extensions";
import {
  createUnusedKeystore,
  generateSeedPhrase,
  hasTestWallet,
  loadKeystore,
  loadSeedPhrase,
  NO_WALLET,
} from "../seed";
import { bitget } from "./bitget";
import { createKeystoreDriver } from "./keystore";
import { metamask } from "./metamask";
import { okx } from "./okx";
import { onekey } from "./onekey";
import { trust } from "./trust";
import type { WalletDriver } from "./types";

const EXTENSION_DRIVERS = { bitget, metamask, okx, onekey, trust } satisfies Partial<
  Record<ExtensionName, WalletDriver>
>;
// "keystore" is the test wallet; "new-keystore" is a wallet nobody has used, created for the test
const KEYSTORES = { keystore: loadKeystore, "new-keystore": createUnusedKeystore };

export type WalletName = keyof typeof EXTENSION_DRIVERS | keyof typeof KEYSTORES;
export type ConnectedWallet = { context: BrowserContext; driver: WalletDriver; extensionId: string };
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
export function launchWallet(name: WalletName, testInfo: TestInfo, newSeed = false) {
  testInfo.skip(!newSeed && name !== "new-keystore" && !hasTestWallet(), NO_WALLET);
  return name in KEYSTORES
    ? launchKeystore(name as keyof typeof KEYSTORES, testInfo)
    : launchExtension(name as keyof typeof EXTENSION_DRIVERS, testInfo, newSeed);
}

// The keystore wallet is part of the widget, so a plain browser is enough
async function launchKeystore(name: keyof typeof KEYSTORES, testInfo: TestInfo): Promise<LaunchedWallet> {
  const browser = await chromium.launch(browserOptions());
  const context = await browser.newContext({
    recordVideo: { dir: testInfo.outputPath("video"), size: viewport },
    viewport,
  });

  return {
    async close() {
      const videos = context.pages().map((page) => page.video());
      await context.close();
      await browser.close();
      await attachVideos(testInfo, await Promise.all(videos.map((video) => video?.path())));
    },
    wallet: { context, driver: createKeystoreDriver(KEYSTORES[name]), extensionId: "" },
  };
}

async function getExtensionId(context: BrowserContext) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL(worker.url()).host;
}

async function launchExtension(
  name: keyof typeof EXTENSION_DRIVERS,
  testInfo: TestInfo,
  newSeed: boolean,
): Promise<LaunchedWallet> {
  testInfo.skip(!existsSync(packagePath(name)), `Run \`bun run extensions:download ${name}\` first`);
  const driver = EXTENSION_DRIVERS[name];
  const { path, version } = ensureExtension(name);
  testInfo.annotations.push({ description: `${name} ${version}`, type: "extension" });

  // A fresh profile per test, so no state leaks between runs
  const profile = mkdtempSync(join(tmpdir(), `e2e-${name}-`));
  const videoDir = testInfo.outputPath("video");
  const launch = (record = false) =>
    chromium.launchPersistentContext(profile, {
      ...browserOptions(),
      // Headless reports a tiny screen, and wallets that position their popup window against it (OneKey) fail to open it
      args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`, "--screen-info={1920x1080}"],
      channel: "chromium",
      recordVideo: record ? { dir: videoDir, size: viewport } : undefined,
      viewport,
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
  await driver
    .importSeed(context, extensionId, newSeed ? generateSeedPhrase() : await loadSeedPhrase())
    .catch(async (error) => {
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

  return {
    async close() {
      await context.close();
      rmSync(profile, { force: true, recursive: true });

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
    wallet: { context, driver, extensionId },
  };
}
