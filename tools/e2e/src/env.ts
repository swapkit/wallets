import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Bun loads .env by itself, but Playwright runs in Node. What is already set wins
const ENV_FILE = resolve(import.meta.dirname, "../.env");
if (!process.versions.bun && existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

// The dev server drops Cardano, NEAR and TON from the keystore wallet, so the wallet-mode tests run a bundled widget
export const BUNDLED_WIDGET = !!process.env.E2E_BUNDLED;
export const WIDGET_URL = process.env.E2E_WIDGET_URL ?? `http://localhost:${BUNDLED_WIDGET ? 5180 : 5173}`;
export const USE_DEV_API = process.env.SWAPKIT_API_ENV === "dev";
export const API_URL = USE_DEV_API ? "https://dev-api.swapkit.dev" : "https://api.swapkit.dev";
