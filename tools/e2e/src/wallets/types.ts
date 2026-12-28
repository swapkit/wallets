import { randomBytes } from "node:crypto";
import type { BrowserContext, Locator } from "@playwright/test";
import type { PopupMatch } from "../popup";

export type WalletDriver = {
  // Label the widget shows in its "Connect wallet" dialog
  widgetLabel: string;
  // WalletOption the widget uses for this wallet, e.g. in `enabledWalletOptions`
  walletOption: string;
  // Types the password of the connected wallet, where the widget itself asks for it
  enterPassword?(input: Locator): Promise<void>;
  // How the connected wallet is named in the widget, when it is not its WalletOption
  walletButtonLabel?: string;
  // Runs in a visible browser: some wallets do not work in a headless one
  needsWindow?: boolean;
  // The extension reloads itself the first time, which leaves it blocked until the browser restarts
  reloadsOnFirstStart?: boolean;
  importSeed(context: BrowserContext, extensionId: string, seed: string): Promise<void>;
  unlock(context: BrowserContext, extensionId: string): Promise<void>;
  // The window that asks to connect; built-in wallets have none
  connectionPopup?: PopupMatch;
  // The windows a transaction goes through, for wallets that may ask more than once (e.g. to switch network)
  transactionPopup?: PopupMatch;
  approveConnection(context: BrowserContext, extensionId: string): Promise<void>;
  approveTransaction(context: BrowserContext, extensionId: string): Promise<void>;
  approveSignature(context: BrowserContext, extensionId: string, message: string): Promise<void>;
  rejectSignature?(context: BrowserContext, extensionId: string, message: string): Promise<void>;
};

// Different on every run, so a leftover browser profile cannot be opened
export const EXTENSION_PASSWORD = `Sk!1${randomBytes(12).toString("hex")}`;
