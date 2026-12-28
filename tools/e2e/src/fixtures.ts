import { writeFileSync } from "node:fs";
import { test as base, type Request, type TestInfo } from "@playwright/test";
import { type Asset, ensureFunds } from "./funding";
import { hasTestWallet, NO_WALLET } from "./seed";
import { Widget } from "./ui/widget";
import { type ConnectedWallet, launchWallet, type WalletName } from "./wallets/launch";

type Options = {
  // What the test wallet must hold before the test starts, e.g. { "ALEO.ALEO": "2" }
  funds: Partial<Record<Asset, string>>;
  // Use a wallet nobody has used instead of the test wallet
  newSeed: boolean;
  walletName: WalletName;
};
type Fixtures = {
  funded: undefined;
  // A second widget, on the keystore with the test wallet, to fund the wallet under test
  funder: Widget;
  wallet: ConnectedWallet;
  widget: Widget;
};

export const test = base.extend<Options & Fixtures>({
  // Buying what is missing can take as long as a swap plus an unshield, so it has its own time limit
  funded: [
    async ({ funds }, use, testInfo) => {
      testInfo.skip(Object.keys(funds).length > 0 && !hasTestWallet(), NO_WALLET);
      for (const [asset, amount] of Object.entries(funds) as [Asset, string][]) {
        await ensureFunds(asset, amount, async (buy) => {
          const { close, wallet } = await launchWallet("keystore", { newSeed: false, testInfo, video: true });
          try {
            await withWidget(wallet, testInfo, `funding-${asset.split("-")[0]}`, buy);
          } finally {
            await close();
          }
        });
      }
      await use(undefined);
    },
    { timeout: 60 * 60_000 },
  ],
  funder: async ({ video }, use, testInfo) => {
    const { close, wallet } = await launchWallet("keystore", { newSeed: false, testInfo, video: video !== "off" });
    try {
      await withWidget(wallet, testInfo, "funder", use);
    } finally {
      await close();
    }
  },
  funds: [{}, { option: true }],

  newSeed: [false, { option: true }],

  wallet: async ({ funded: _, newSeed, video, walletName }, use, testInfo) => {
    const { close, wallet } = await launchWallet(walletName, { newSeed, testInfo, video: video !== "off" });
    try {
      await use(wallet);
    } finally {
      await close();
    }
  },
  walletName: ["keystore", { option: true }],

  widget: ({ wallet }, use, testInfo) => withWidget(wallet, testInfo, "widget", use),
});

// Opens a tab for the widget and attaches its console errors and API failures to the report
async function withWidget(
  wallet: ConnectedWallet,
  testInfo: TestInfo,
  name: string,
  use: (widget: Widget) => Promise<void>,
) {
  const page = await wallet.context.newPage();
  const logs: string[] = [];
  page.on("console", (message) => {
    if (process.env.E2E_DEBUG || message.type() === "error" || message.type() === "warning")
      logs.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => logs.push(`[pageerror] ${error.stack ?? error.message}`));
  const pending = new Set<Request>();
  const isApi = (request: Request) => new URL(request.url()).hostname.endsWith("swapkit.dev");
  page.on("request", (request) => isApi(request) && pending.add(request));
  page.on("requestfailed", (request) => {
    pending.delete(request);
    if (isApi(request)) logs.push(`[api] ${request.method()} ${request.url()} failed: ${request.failure()?.errorText}`);
  });
  page.on("requestfinished", async (request) => {
    pending.delete(request);
    // The browser may be closing already
    const response = await request.response().catch(() => null);
    const status = response?.status();
    if (isApi(request) && request.method() !== "GET") logs.push(`[api] ${request.method()} ${request.url()} ${status}`);
  });

  try {
    await use(new Widget(page, wallet));
  } finally {
    for (const request of pending) logs.push(`[api] ${request.method()} ${request.url()} never answered`);
    if (logs.length > 0) {
      const path = testInfo.outputPath(`${name}-console.txt`);
      writeFileSync(path, logs.join("\n"));
      await testInfo.attach(`${name}-console`, { contentType: "text/plain", path });
    }
  }
}

export { expect } from "@playwright/test";
