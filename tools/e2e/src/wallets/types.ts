import type { BrowserContext } from "@playwright/test";

export type WalletDriver = {
  // Label the widget shows in its "Connect wallet" dialog
  widgetLabel: string;
  importSeed(context: BrowserContext, extensionId: string, seed: string): Promise<void>;
  unlock(context: BrowserContext, extensionId: string): Promise<void>;
  approveConnection(context: BrowserContext, extensionId: string): Promise<void>;
  approveTransaction(context: BrowserContext, extensionId: string): Promise<void>;
};

export const EXTENSION_PASSWORD = "SwapKit-e2e-2026!";
