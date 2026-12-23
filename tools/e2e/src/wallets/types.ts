import type { BrowserContext, Locator } from "@playwright/test";

export type WalletDriver = {
  // Label the widget shows in its "Connect wallet" dialog
  widgetLabel: string;
  // WalletOption the widget uses for this wallet, e.g. in `enabledWalletOptions`
  walletOption: string;
  importSeed(context: BrowserContext, extensionId: string, seed: string): Promise<void>;
  unlock(context: BrowserContext, extensionId: string): Promise<void>;
  approveConnection(context: BrowserContext, extensionId: string): Promise<void>;
  approveTransaction(context: BrowserContext, extensionId: string): Promise<void>;
  approveSignature(context: BrowserContext, extensionId: string, message: string): Promise<void>;
  // Fills a "Keystore password" field; only the keystore wallet has one
  enterPassword?(input: Locator): Promise<void>;
};

export const EXTENSION_PASSWORD = "SwapKit-e2e-2026!";
