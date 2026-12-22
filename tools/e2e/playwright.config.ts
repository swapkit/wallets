import { defineConfig } from "@playwright/test";

import { WIDGET_URL } from "./src/env";

// Set before the workers start, so they all share the spending limit of the run
process.env.E2E_RUN_ID ??= String(Date.now());

export default defineConfig({
  forbidOnly: !!process.env.CI,
  // Spending real funds is always asked for: `bun run test:all`
  grepInvert: process.env.E2E_SPEND ? undefined : /@funds/,
  outputDir: "test-results",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }], ["./src/summary-reporter.ts"]],
  // Real funds move: a failed run is investigated, never retried blindly.
  retries: 0,
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
  timeout: 10 * 60_000,
  use: { actionTimeout: 20_000, screenshot: "only-on-failure", trace: "retain-on-failure", video: "retain-on-failure" },
  webServer: process.env.E2E_WIDGET_URL
    ? undefined
    : {
        command: "bun run --cwd ../../playgrounds/vite-lite dev --port 5173 --strictPort --host 127.0.0.1",
        reuseExistingServer: true,
        timeout: 180_000,
        url: WIDGET_URL,
      },
  workers: 1,
});
