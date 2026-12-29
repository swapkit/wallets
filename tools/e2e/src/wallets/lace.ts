import { expect, type Page } from "@playwright/test";
import { approveInPopup, escapeRegExp } from "../popup";
import { pasteSecret } from "../seed";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

// Its request window is smaller than the page drawn in it, which leaves part of the request out of sight
async function fitWindow(page: Page) {
  await page.setViewportSize({ height: 720, width: 1000 });
}

async function unlockIfLocked(page: Page) {
  const password = page.getByTestId("authentication-prompt-input-value");
  if (!(await password.isVisible().catch(() => false))) return;
  await password.fill(EXTENSION_PASSWORD);
  await password.press("Enter");
  await expect(password).toBeHidden({ timeout: 30_000 });
}

// Lace shows a text with anything outside ASCII as hex
function signaturePopup(message: string) {
  return new RegExp(`Confirm Data[^]*(${escapeRegExp(message)}|${Buffer.from(message).toString("hex")})`);
}

export const lace: WalletDriver = {
  async approveConnection(context, extensionId) {
    await approveInPopup(context, extensionId, {
      contains: /Authorize DApp/,
      labels: ["Authorize"],
      mouse: true,
      async prepare(page) {
        await fitWindow(page);
        await unlockIfLocked(page);
        const account = page.getByText("Select Account", { exact: true });
        if (!(await account.isVisible().catch(() => false))) return;
        await account.click();
        await page.getByTestId("dropdown-menu-item-0").click();
      },
    });
  },

  async approveSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, {
      contains: signaturePopup(message),
      labels: ["Confirm"],
      mouse: true,
      prepare: fitWindow,
    });
    // The password comes after the confirmation
    const password = () =>
      context.pages().map((page) => page.getByTestId("authentication-prompt-input-value").filter({ visible: true }));
    await expect
      .poll(async () => {
        for (const input of password()) {
          if (!(await input.isVisible().catch(() => false))) continue;
          await input.fill(EXTENSION_PASSWORD);
          await input.press("Enter");
          return true;
        }
        return false;
      })
      .toBe(true);
  },

  approveTransaction: () => Promise.reject(new Error("Lace transactions are not automated yet")),

  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/expo/index.html`);
    const press = (name: string) => page.getByText(name, { exact: true }).last().click();
    await press("Restore Wallet");
    await pasteSecret(page.getByTestId("restore-passphrase-input-value"), seed);
    await press("Next");
    await page.getByTestId("new-password-input-value").fill(EXTENSION_PASSWORD);
    await page.getByTestId("confirm-password-input-value").fill(EXTENSION_PASSWORD);
    await press("Next");
    await press("Finish Setup");
    await expect(page.getByTestId("receive-icon-button")).toBeVisible({ timeout: 60_000 });
    await page.close();
  },
  // Its server sends no settings to a headless browser, and without them it refuses every site
  needsWindow: true,

  async rejectSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, {
      contains: signaturePopup(message),
      labels: ["Cancel"],
      mouse: true,
      prepare: fitWindow,
    });
  },
  reloadsOnFirstStart: true,

  // It asks for its password in the window of each request
  unlock: () => Promise.resolve(),
  walletButtonLabel: "lace",
  walletOption: "CIP30",
  widgetLabel: "lace",
};
