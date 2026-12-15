import { defineConfig } from "@playwright/test";

import { WIDGET_URL } from "./src/env";

export default defineConfig({
  forbidOnly: !!process.env.CI,
  outputDir: "test-results",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  // Real funds move: a failed run is investigated, never retried blindly.
  retries: 0,
  testDir: "tests",
  testMatch: "**/*.e2e.ts",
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
