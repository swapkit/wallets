import { defineConfig } from "@playwright/test";

import { WIDGET_URL } from "./src/env";

export default defineConfig({
  forbidOnly: !!process.env.CI,
  outputDir: "test-results",
  // Swaps spend real funds; signing moves nothing but needs unreleased code (see README)
  projects: [
    { name: "swaps", testMatch: "**/*.e2e.ts" },
    { name: "signing", testMatch: "**/*.signing.ts", timeout: 4 * 60_000, use: { actionTimeout: 20_000 } },
    // Never traced: the keystore password is typed in the page
    { name: "aleo", testMatch: "**/*.aleo.ts", use: { trace: "off" } },
    // Buys ALEO when the wallet is short of it, so it can take as long as a swap plus an unshield
    { name: "aleo-setup", testMatch: "**/aleo.setup.ts", timeout: 60 * 60_000, use: { trace: "off" } },
    {
      dependencies: ["aleo-setup"],
      name: "aleo-live",
      testMatch: "**/*.aleo-live.ts",
      timeout: 60 * 60_000,
      use: { trace: "off" },
    },
  ],
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }], ["./src/links-reporter.ts"]],
  // Real funds move: a failed run is investigated, never retried blindly.
  retries: 0,
  testDir: "tests",
  timeout: 10 * 60_000,
  use: { screenshot: "only-on-failure", trace: "retain-on-failure", video: "retain-on-failure" },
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
