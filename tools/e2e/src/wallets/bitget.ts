import { expect, type Page } from "@playwright/test";
import { approveInPopup, escapeRegExp } from "../popup";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

async function typePassword(page: Page) {
  const password = page.locator('input[type="password"]').first();
  // Bitget ignores fill(): the unlock button stays disabled until keys are typed
  await password.click();
  await password.pressSequentially(EXTENSION_PASSWORD, { delay: 20 });
  const unlockButton = page.getByRole("button", { name: /^unlock/i }).first();
  await expect(unlockButton).toBeEnabled();
  await unlockButton.click();
  await expect(password).toBeHidden({ timeout: 15_000 });
}

async function unlockIfLocked(page: Page) {
  if (
    await page
      .getByText("Enter your password to unlock")
      .isVisible()
      .catch(() => false)
  )
    await typePassword(page);
}

export const bitget: WalletDriver = {
  async approveConnection(context, extensionId) {
    await approveInPopup(context, extensionId, {
      contains: /connection request/i,
      labels: ["Connect"],
      prepare: unlockIfLocked,
    });
  },

  async approveSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, {
      contains: new RegExp(`Signature data\\s+${escapeRegExp(message)}`),
      labels: ["Agree", "Confirm"],
      prepare: unlockIfLocked,
    });
  },

  async approveTransaction(context, extensionId) {
    // Switching network comes first when the wallet sits on another EVM chain, adding it if it was never used
    const { clicked } = await approveInPopup(context, extensionId, {
      contains: /switch networks|Signature confirmation/i,
      labels: ["Approve", "Add a network", "Confirm"],
      prepare: unlockIfLocked,
    });
    if (clicked !== "Confirm") {
      await approveInPopup(context, extensionId, {
        contains: /Signature confirmation/i,
        labels: ["Confirm"],
        prepare: unlockIfLocked,
      });
    }
  },

  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/onboarding.html`);

    await page.getByText("Import an existing wallet").click();
    const words = seed.split(/\s+/);
    const inputs = page.locator("input");
    await expect(inputs).toHaveCount(words.length);
    for (const [index, word] of words.entries()) await inputs.nth(index).fill(word);
    await page.getByRole("button", { name: "Confirm" }).click();

    const pins = page.locator('input[type="password"]');
    await expect(pins).toHaveCount(2);
    for (const pin of await pins.all()) await pin.fill(EXTENSION_PASSWORD);
    await page.getByRole("button", { name: "Confirm" }).last().click();

    await expect(page.getByText("Wallet imported")).toBeVisible({ timeout: 90_000 });
    // Requests from sites stay pending until onboarding is closed this way
    await page.getByText("Open wallet").click();
    await page.waitForEvent("close", { timeout: 10_000 }).catch(() => page.close());
  },

  async unlock(context, extensionId) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);

    const locked = page.getByText("Enter your password to unlock");
    await expect(locked.or(page.getByText("Receive", { exact: true }).first())).toBeVisible({ timeout: 30_000 });
    await unlockIfLocked(page);
    await page.close();
  },
  walletOption: "BITGET",
  widgetLabel: "Bitget Wallet",
};
