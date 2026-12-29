import { defineConfig } from "@playwright/test";

import { BUNDLED_WIDGET, WIDGET_URL } from "./src/env";

// Set before the workers start, so they all share the spending limit of the run
process.env.E2E_RUN_ID ??= String(Date.now());

const VITE = "bun run --cwd ../../playgrounds/vite-lite";
const OUT = "--outDir node_modules/.e2e-widget";

export default defineConfig({
  forbidOnly: !!process.env.CI,
  globalSetup: "./src/global-setup.ts",
  // Spending real funds is always asked for: `bun run test:all`
  grepInvert: process.env.E2E_SPEND ? undefined : /@funds/,
  outputDir: "test-results",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }], ["./src/summary-reporter.ts"]],
  // Real funds move: a failed run is investigated, never retried blindly.
  retries: 0,
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  timeout: 10 * 60_000,
  use: {
    actionTimeout: 20_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: process.env.E2E_VIDEO ? "on" : "off",
  },
  webServer: process.env.E2E_WIDGET_URL
    ? undefined
    : {
        // Wallet mode is experimental, and only a build with NODE_ENV=development has it
        command: BUNDLED_WIDGET
          ? `NODE_ENV=development ${VITE} build --mode development --sourcemap false ${OUT} && ${VITE} preview ${OUT} --port 5180 --strictPort --host 127.0.0.1`
          : `${VITE} dev --port 5173 --strictPort --host 127.0.0.1`,
        reuseExistingServer: true,
        timeout: 6 * 60_000,
        url: WIDGET_URL,
      },
  workers: 1,
});
