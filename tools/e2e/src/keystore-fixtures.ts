import { chromium } from "@playwright/test";
import { test as base } from "./fixtures";
import { createUnusedKeystore, loadKeystore } from "./seed";
import { createKeystoreDriver } from "./wallets/keystore";

// Same widget fixture as the extension tests, on a plain browser: the keystore wallet needs no extension
export const test = base.extend<{ unusedWallet: boolean }>({
  unusedWallet: [false, { option: true }],

  wallet: async ({ unusedWallet, walletName: _ }, use, testInfo) => {
    const browser = await chromium.launch({
      headless: !process.env.HEADED,
      proxy: process.env.HTTPS_PROXY ? { bypass: "localhost,127.0.0.1", server: process.env.HTTPS_PROXY } : undefined,
    });
    const context = await browser.newContext({
      recordVideo: { dir: testInfo.outputPath("video"), size: { height: 900, width: 1280 } },
      viewport: { height: 900, width: 1280 },
    });

    const driver = createKeystoreDriver(unusedWallet ? createUnusedKeystore : loadKeystore);
    await use({ context, driver, extensionId: "", version: "built-in" });

    const videos = context.pages().map((page) => page.video());
    await context.close();
    await browser.close();
    if (testInfo.status !== testInfo.expectedStatus || process.env.E2E_VIDEO) {
      for (const [index, video] of videos.entries()) {
        const path = await video?.path();
        if (path) await testInfo.attach(`video-${index}`, { contentType: "video/webm", path });
      }
    }
  },
});

export { expect } from "@playwright/test";
