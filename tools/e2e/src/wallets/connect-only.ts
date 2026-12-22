import { expect } from "@playwright/test";
import { approveInPopup, unlockIfLocked } from "../popup";
import type { WalletDriver } from "./types";

type ConnectOnlyWallet = Pick<WalletDriver, "importSeed" | "walletOption" | "widgetLabel"> & {
  approveLabels: string[];
  popupPath: string;
  // The wallet asks for approval in this same page instead of opening a window
  staysOpen?: boolean;
  // Text of the wallet's home screen, shown once it is unlocked
  unlockedText: string | RegExp;
};

// Wallets whose connection is automated, but not their transactions or signatures
export function connectOnlyDriver({
  approveLabels,
  importSeed,
  popupPath,
  staysOpen,
  unlockedText,
  walletOption,
  widgetLabel,
}: ConnectOnlyWallet): WalletDriver {
  const connectionPopup = { labels: approveLabels, prepare: unlockIfLocked };
  const notAutomated = () => Promise.reject(new Error(`${widgetLabel} approvals are not automated yet`));

  return {
    async approveConnection(context, extensionId) {
      await approveInPopup(context, extensionId, connectionPopup);
    },
    approveSignature: notAutomated,
    approveTransaction: notAutomated,
    connectionPopup,
    importSeed,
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
