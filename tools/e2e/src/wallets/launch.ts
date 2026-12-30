import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type BrowserContext, chromium, type Page, type TestInfo } from "@playwright/test";
import { type ExtensionName, ensureExtension, packagePath } from "../extensions";
import { ledgerDriver, trezorDriver } from "../hardware/drivers";
import { plugInLedger } from "../hardware/fake-hid";
import { missingForLedger, startLedger } from "../hardware/ledger";
import { missingForTrezor, startTrezor } from "../hardware/trezor";
import { hasTestWallet, loadSeedPhrase, NO_WALLET, wrapInKeystore } from "../seed";
import { createTempFolder, removeFolder } from "../temp-folders";
import { bitget } from "./bitget";
import { coinbase } from "./coinbase";
import { keplr } from "./keplr";
import { createKeystoreDriver } from "./keystore";
import { metamask } from "./metamask";
import { okx } from "./okx";
import { phantom } from "./phantom";
import { tronlink } from "./tronlink";
import { trust } from "./trust";
import type { WalletDriver } from "./types";

const EXTENSION_DRIVERS = { bitget, coinbase, keplr, metamask, okx, phantom, tronlink, trust } satisfies Partial<
  Record<ExtensionName, WalletDriver>
>;

type ExtensionWalletName = keyof typeof EXTENSION_DRIVERS;
// A Ledger has one app open at a time
const LEDGER_APPS = { "ledger-bitcoin": "bitcoin", "ledger-ethereum": "ethereum" } as const;
type HardwareWalletName = keyof typeof LEDGER_APPS | "trezor";
export type WalletName = ExtensionWalletName | HardwareWalletName | "keystore";
export type ConnectedWallet = {
  context: BrowserContext;
  // What a hardware wallet has shown on its screen, page by page
  devicePages?: string[];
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

async function attachVideos(testInfo: TestInfo, videos: (string | undefined)[]) {
  for (const [index, path] of videos.entries()) {
    if (path) await testInfo.attach(`video-${index}`, { contentType: "video/webm", path });
  }
}

// A browser with the test wallet ready to be connected to the widget
export async function launchWallet(name: WalletName, { testInfo, video }: LaunchOptions) {
  testInfo.skip(!hasTestWallet(), NO_WALLET);
  const seedPhrase = await loadSeedPhrase();

  if (name in EXTENSION_DRIVERS) return launchExtension(name as ExtensionWalletName, seedPhrase, { testInfo, video });
  if (name !== "keystore") return launchHardware(name as HardwareWalletName, seedPhrase, { testInfo, video });
  const driver = createKeystoreDriver(() => wrapInKeystore(seedPhrase));
  return launchBrowser(driver, seedPhrase, { testInfo, video });
}

// The real apps of each device, running in its maker's simulator
async function launchHardware(name: HardwareWalletName, seedPhrase: string, options: LaunchOptions) {
  const isTrezor = name === "trezor";
  const missing = isTrezor ? missingForTrezor() : missingForLedger(LEDGER_APPS[name]);
  options.testInfo.skip(!!missing, missing);

  const pages: string[] = [];
  const ledger = isTrezor ? undefined : await startLedger(LEDGER_APPS[name], seedPhrase);
  const device = ledger?.device ?? (await startTrezor(seedPhrase));
  try {
    const driver = isTrezor ? trezorDriver(device, pages) : ledgerDriver(device, pages);
    const { close, wallet } = await launchBrowser(driver, seedPhrase, options, isTrezor);
    if (ledger) await plugInLedger(wallet.context, ledger.exchange);
    return { close: () => close().finally(device.stop), wallet: { ...wallet, devicePages: pages } };
  } catch (error) {
    device.stop();
    throw error;
  }
}

// Trezor Suite runs on its own site and reaches the simulator through localhost
const TREZOR_BROWSER = { args: ["--disable-features=LocalNetworkAccessChecks"], channel: "chromium" };

// It also turns away a browser that says it is headless
const headedUserAgent = (version: string) =>
  `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version.split(".")[0]}.0.0.0 Safari/537.36`;

// Wallets that are not an extension only need a plain browser
async function launchBrowser(
  driver: WalletDriver,
  seedPhrase: string,
  { testInfo, video }: LaunchOptions,
  isTrezor = false,
): Promise<LaunchedWallet> {
  const browser = await chromium.launch({ ...browserOptions(), ...(isTrezor && TREZOR_BROWSER) });
  const context = await browser.newContext({
    recordVideo: video ? { dir: testInfo.outputPath("video"), size: viewport } : undefined,
    // Trezor Suite turns away a browser that says it is headless
    userAgent: isTrezor ? headedUserAgent(browser.version()) : undefined,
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
    const opened: { at: number; page: Page }[] = [];
    ready.on("page", (page) => opened.push({ at: Date.now(), page }));
    await getExtensionId(ready);
    await driver.unlock(ready, extensionId);

    return {
      async close() {
        await ready.close().finally(() => removeFolder(profile));
        if (!video) return;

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
    removeFolder(profile);
    throw error;
  }
}
