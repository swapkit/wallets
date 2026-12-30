import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  type BrowserContext,
  type BrowserContextOptions,
  chromium,
  devices,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { type ExtensionName, ensureExtension, packagePath } from "../extensions";
import { hasTestWallet, loadSeedPhrase, NO_WALLET, wrapInKeystore } from "../seed";
import { createTempFolder, removeFolder } from "../temp-folders";
import { startTrezor, TREZOR_SEED } from "../trezor/emulator";
import { TREZOR_VERSION, whyTrezorCannotRun } from "../trezor/tools";
import { bitget } from "./bitget";
import { keplr } from "./keplr";
import { createKeystoreDriver } from "./keystore";
import { metamask } from "./metamask";
import { okx } from "./okx";
import { phantom } from "./phantom";
import { createTrezorDriver } from "./trezor";
import { tronlink } from "./tronlink";
import { trust } from "./trust";
import type { WalletDriver } from "./types";

const EXTENSION_DRIVERS = { bitget, keplr, metamask, okx, phantom, tronlink, trust } satisfies Partial<
  Record<ExtensionName, WalletDriver>
>;

type ExtensionWalletName = keyof typeof EXTENSION_DRIVERS;
export type WalletName = ExtensionWalletName | "keystore" | "trezor";
export type ConnectedWallet = {
  context: BrowserContext;
  driver: WalletDriver;
  extensionId: string;
  // A function, so printing the wallet never shows it
  seedPhrase: () => string;
};
type LaunchOptions = { testInfo: TestInfo; video: boolean };
type LaunchedWallet = { close: () => Promise<void>; wallet: ConnectedWallet };

const viewport = { height: 900, width: 1280 };

const browserOptions = () => ({
  headless: !process.env.HEADED,
  proxy: process.env.HTTPS_PROXY ? { bypass: "localhost,127.0.0.1", server: process.env.HTTPS_PROXY } : undefined,
  // Recordings are evidence for people, so each step stays on screen long enough to be read
  slowMo: process.env.E2E_VIDEO ? 400 : 0,
});

// Each tab and wallet window is its own video; the timeline lets them be lined up afterwards
function trackVideos(context: BrowserContext, videoDir: string, testInfo: TestInfo) {
  const opened: { at: number; page: Page }[] = [];
  context.on("page", (page) => opened.push({ at: Date.now(), page }));

  return async () => {
    const timeline = await Promise.all(
      opened.map(async ({ at, page }) => ({ at, url: page.url(), video: await page.video()?.path() })),
    );
    mkdirSync(videoDir, { recursive: true });
    writeFileSync(join(videoDir, "timeline.json"), JSON.stringify(timeline, null, 2));
    for (const [index, { video }] of timeline.entries()) {
      if (video) await testInfo.attach(`video-${index}`, { contentType: "video/webm", path: video });
    }
  };
}

// A browser with the test wallet ready to be connected to the widget
export async function launchWallet(name: WalletName, { testInfo, video }: LaunchOptions) {
  if (name === "trezor") return launchTrezor({ testInfo, video });

  testInfo.skip(!hasTestWallet(), NO_WALLET);
  const seedPhrase = await loadSeedPhrase();

  if (name in EXTENSION_DRIVERS) return launchExtension(name as ExtensionWalletName, seedPhrase, { testInfo, video });
  const driver = createKeystoreDriver(() => wrapInKeystore(seedPhrase));
  return launchBrowser(driver, seedPhrase, { testInfo, video });
}

async function launchTrezor(options: LaunchOptions): Promise<LaunchedWallet> {
  const { testInfo } = options;
  const reason = whyTrezorCannotRun();
  testInfo.skip(!!reason, reason ?? "");
  testInfo.annotations.push({ description: TREZOR_VERSION, type: "trezor" });

  const device = await startTrezor();
  try {
    const { close, wallet } = await launchBrowser(createTrezorDriver(device), TREZOR_SEED, options, {
      // Trezor's window refuses the headless shell and any browser that calls itself headless
      channel: "chromium",
      // What a person allows in the browser the first time they use Trezor's window
      permissions: ["storage-access", "local-network-access"],
      userAgent: devices["Desktop Chrome"].userAgent,
    });
    return { close: () => close().finally(device.stop), wallet };
  } catch (error) {
    device.stop();
    throw error;
  }
}

// For wallets that need no extension
async function launchBrowser(
  driver: WalletDriver,
  seedPhrase: string,
  { testInfo, video }: LaunchOptions,
  { channel, ...contextOptions }: BrowserContextOptions & { channel?: string } = {},
): Promise<LaunchedWallet> {
  const browser = await chromium.launch({ ...browserOptions(), channel });
  const videoDir = testInfo.outputPath("video");
  const context = await browser.newContext({
    ...contextOptions,
    recordVideo: video ? { dir: videoDir, size: viewport } : undefined,
    viewport,
  });
  const saveVideos = trackVideos(context, videoDir, testInfo);

  return {
    async close() {
      await context.close();
      await browser.close();
      if (video) await saveVideos();
    },
    wallet: { context, driver, extensionId: "", seedPhrase: () => seedPhrase },
  };
}

async function getExtensionId(context: BrowserContext) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL(worker.url()).host;
}

type ImportedWallet = {
  extensionId: string;
  name: ExtensionWalletName;
  path: string;
  profile: string;
  version: string;
};

// The last wallet imported by this process. Its tests share the unpacked extension, whose path gives it its id
let imported: ImportedWallet | undefined;

// Importing takes longer than most tests, so it is done once per wallet and each test starts from a copy of the profile
async function importWallet(name: ExtensionWalletName, seedPhrase: string) {
  if (imported?.name === name) return imported;
  if (imported) [imported.path, imported.profile].forEach(removeFolder);
  imported = undefined;

  const driver = EXTENSION_DRIVERS[name];
  const { path, version } = ensureExtension(name);
  const profile = createTempFolder(name);
  let context: BrowserContext | undefined;
  try {
    context = await launchProfile(profile, path);
    const extensionId = await getExtensionId(context);
    // Trace snapshots and screencast frames would show the pasted seed: nothing is recorded during the import
    await context.tracing.stopChunk().catch(() => {});
    await driver.importSeed(context, extensionId, seedPhrase);
    await closeBlank(context);
    imported = { extensionId, name, path, profile, version };
    return imported;
  } catch (error) {
    if (context) await closeBlank(context).catch(() => {});
    [path, profile].forEach(removeFolder);
    throw error;
  }
}

function launchProfile(profile: string, extensionPath: string, videoDir?: string) {
  return chromium.launchPersistentContext(profile, {
    ...browserOptions(),
    // Headless reports a tiny screen, and wallets that position their popup window against it fail to open it
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      "--screen-info={1920x1080}",
    ],
    channel: "chromium",
    recordVideo: videoDir ? { dir: videoDir, size: viewport } : undefined,
    viewport,
  });
}

// Closing a context screenshots its pages for the failure report: blank them first so no typed seed is kept
async function closeBlank(opened: BrowserContext) {
  await Promise.all(opened.pages().map((page) => page.goto("about:blank").catch(() => page.close().catch(() => {}))));
  // Closing fails when the recording was stopped and never resumed
  await opened.tracing.startChunk().catch(() => {});
  await opened.close();
}

async function launchExtension(
  name: ExtensionWalletName,
  seedPhrase: string,
  { testInfo, video }: LaunchOptions,
): Promise<LaunchedWallet> {
  testInfo.skip(!existsSync(packagePath(name)), `Run \`bun run extensions:download ${name}\` first`);
  const { extensionId, path, profile: importedProfile, version } = await importWallet(name, seedPhrase);
  const driver = EXTENSION_DRIVERS[name];
  testInfo.annotations.push({ description: `${name} ${version}`, type: "extension" });

  // Its own copy per test, so no state leaks between them
  const profile = createTempFolder(name);
  const videoDir = testInfo.outputPath("video");
  let context: BrowserContext | undefined;

  try {
    cpSync(importedProfile, profile, {
      filter: (source) => !basename(source).startsWith("Singleton"),
      recursive: true,
    });
    // Recording starts here so the seed phrase typed during the import never ends up in a video
    const ready = await launchProfile(profile, path, video ? videoDir : undefined);
    context = ready;
    const saveVideos = trackVideos(ready, videoDir, testInfo);
    await getExtensionId(ready);
    await driver.unlock(ready, extensionId);

    return {
      async close() {
        await ready.close().finally(() => removeFolder(profile));
        if (video) await saveVideos();
      },
      wallet: { context: ready, driver, extensionId, seedPhrase: () => seedPhrase },
    };
  } catch (error) {
    await context?.close().catch(() => {});
    removeFolder(profile);
    throw error;
  }
}
