import { expect, type Page } from "@playwright/test";
import { approveInPopup } from "../popup";
import { pasteSecret } from "../seed";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

// OneKey runs under SES lockdown: page.evaluate is refused, so everything goes through locators
async function unlockIfLocked(page: Page) {
  const passcode = page
    .getByPlaceholder(/passcode|password/i)
    .filter({ visible: true })
    .first();
  if (!(await passcode.isVisible().catch(() => false))) return;
  await passcode.fill(EXTENSION_PASSWORD);
  await passcode.press("Enter");
  await expect(passcode).toBeHidden({ timeout: 15_000 });
}

const connectionPopup = { labels: ["Approve", "Connect", "Confirm"], prepare: unlockIfLocked };

export const onekey: WalletDriver = {
  async approveConnection(context, extensionId) {
    await approveInPopup(context, extensionId, connectionPopup);
  },

  async approveSignature(context, extensionId) {
    await approveInPopup(context, extensionId, { labels: ["Confirm", "Sign", "Approve"], prepare: unlockIfLocked });
  },

  approveTransaction() {
    return Promise.reject(new Error("OneKey transactions are not automated yet"));
  },

  connectionPopup,

  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/ui-expand-tab.html#/onboarding/get-started`);

    await page.getByText("Add existing wallet", { exact: true }).click();
    await page.getByRole("button", { name: "Import phrase or private key" }).click();
    await pasteSecret(page.getByRole("textbox").first(), seed);
    // The word suggestion popover covers Confirm until the field loses focus
    await page.getByText("What is a recovery phrase?").click({ force: true });
    await page.getByRole("button", { exact: true, name: "Confirm" }).click();

    for (const placeholder of ["Create a strong passcode", "Re-enter your passcode"])
      await page.getByPlaceholder(placeholder).fill(EXTENSION_PASSWORD);
    await page.getByRole("button", { name: "Set passcode" }).click();
    await page.getByRole("button", { name: "Enter wallet" }).click({ timeout: 90_000 });
    await expect(page.getByRole("button", { name: "Account #1" })).toBeVisible({ timeout: 30_000 });
    await page.close();
  },

  async unlock(context, extensionId) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/ui-expand-tab.html`);
    const passcode = page
      .getByPlaceholder(/passcode|password/i)
      .filter({ visible: true })
      .first();
    await expect(passcode.or(page.getByRole("button", { name: "Account #1" }))).toBeVisible({ timeout: 30_000 });
    await unlockIfLocked(page);
    await page.close();
  },
  walletOption: "ONEKEY",
  widgetLabel: "OneKey",
};
