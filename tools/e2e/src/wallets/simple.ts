import { type BrowserContext, expect } from "@playwright/test";
import { approveInPopup, escapeRegExp, unlockIfLocked } from "../popup";
import type { WalletDriver } from "./types";

type SimpleWallet = Pick<WalletDriver, "importSeed" | "walletOption" | "widgetLabel"> & {
  approveLabels: string[];
  transactionLabels: string[];
  popupPath: string;
  // Heading of the window that asks to sign a message, for wallets whose signatures are automated
  signature?: { heading: string; mouse?: boolean };
  // The wallet asks for approval in this same page instead of opening a window
  staysOpen?: boolean;
  // Text of the wallet's home screen, shown once it is unlocked
  unlockedText: string | RegExp;
};

// Wallets whose approvals are one button
export function simpleDriver({
  approveLabels,
  importSeed,
  popupPath,
  signature,
  staysOpen,
  transactionLabels,
  unlockedText,
  walletOption,
  widgetLabel,
}: SimpleWallet): WalletDriver {
  const connectionPopup = { labels: approveLabels, prepare: unlockIfLocked };
  const transactionPopup = { labels: transactionLabels, mouse: true, prepare: unlockIfLocked };

  const answerSignature =
    ({ heading, mouse }: NonNullable<SimpleWallet["signature"]>, label: string) =>
    async (context: BrowserContext, extensionId: string, message: string) => {
      const contains = new RegExp(`${heading}[^]*${escapeRegExp(message)}`);
      await approveInPopup(context, extensionId, { contains, labels: [label], mouse, prepare: unlockIfLocked });
    };

  return {
    async approveConnection(context, extensionId) {
      await approveInPopup(context, extensionId, connectionPopup);
    },
    approveSignature: signature
      ? answerSignature(signature, "Confirm")
      : () => Promise.reject(new Error(`${widgetLabel} signatures are not automated yet`)),
    async approveTransaction(context, extensionId) {
      await approveInPopup(context, extensionId, transactionPopup);
    },
    connectionPopup,
    importSeed,
    rejectSignature: signature && answerSignature(signature, "Cancel"),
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
