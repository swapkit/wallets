import { expect } from "@playwright/test";
import { approveInPopup, unlockIfLocked } from "../popup";
import type { WalletDriver } from "./types";

type SimpleWallet = Pick<WalletDriver, "importSeed" | "walletOption" | "widgetLabel"> & {
  approveLabels: string[];
  transactionLabels: string[];
  popupPath: string;
  // The wallet asks for approval in this same page instead of opening a window
  staysOpen?: boolean;
  // Text of the wallet's home screen, shown once it is unlocked
  unlockedText: string | RegExp;
};

// Wallets whose approvals are one button; their message signatures are not automated
export function simpleDriver({
  approveLabels,
  importSeed,
  popupPath,
  staysOpen,
  transactionLabels,
  unlockedText,
  walletOption,
  widgetLabel,
}: SimpleWallet): WalletDriver {
  const connectionPopup = { labels: approveLabels, prepare: unlockIfLocked };
  const transactionPopup = { labels: transactionLabels, mouse: true, prepare: unlockIfLocked };

  return {
    async approveConnection(context, extensionId) {
      await approveInPopup(context, extensionId, connectionPopup);
    },
    approveSignature: () => Promise.reject(new Error(`${widgetLabel} signatures are not automated yet`)),
    async approveTransaction(context, extensionId) {
      await approveInPopup(context, extensionId, transactionPopup);
    },
    connectionPopup,
    importSeed,
    transactionPopup,
    async unlock(context, extensionId) {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/${popupPath}`);
      const password = page.locator('input[type="password"]').filter({ visible: true }).first();
      const home = page.getByText(unlockedText).filter({ visible: true }).first();
      await expect(password.or(home).first()).toBeVisible({ timeout: 60_000 });
      await unlockIfLocked(page);
      await expect(home).toBeVisible({ timeout: 60_000 });
      if (!staysOpen) await page.close();
    },
    walletOption,
    widgetLabel,
  };
}
