import { expect, type Page } from "@playwright/test";
import { approveInPopup, clickTopmostButton, escapeRegExp, isPopupOpen } from "../popup";
import { pasteSecret } from "../seed";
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

// A fresh import has no key for chains like Sui yet: Bitget offers to add it ("Add Sui assets"), then asks to connect again
async function prepareConnection(page: Page) {
  await unlockIfLocked(page);
  for (const prompt of [/^Add \w+ assets$/, /^Public key added/]) {
    if (
      await page
        .getByText(prompt)
        .first()
        .isVisible()
        .catch(() => false)
    )
      await clickTopmostButton(page, ["Confirm"]);
  }
}

const connectionPopup = { contains: /connection request/i, labels: ["Connect"], prepare: prepareConnection };

// Switching network comes first when the wallet sits on another EVM chain, adding it if it was never used
const transactionPopup = { labels: ["Approve", "Add a network", "Agree", "Confirm"], prepare: unlockIfLocked };

// Bitcoin requests are shown as JSON, with the message escaped inside
const signaturePopup = (message: string) => ({
  contains: new RegExp(
    `Signature data\\s+(${escapeRegExp(message)}|\\{"message":${escapeRegExp(JSON.stringify(message))})`,
  ),
  prepare: unlockIfLocked,
});

export const bitget: WalletDriver = {
  async approveConnection(context, extensionId) {
    const match = connectionPopup;
    await approveInPopup(context, extensionId, match);
    // The add-key prompt shows up after Connect and holds the request open until Connect is pressed again
    for (let round = 0; round < 3; round++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (!(await isPopupOpen(context, extensionId, match.contains))) return;
      await approveInPopup(context, extensionId, { ...match, timeoutMs: 15_000 }).catch(() => {});
    }
  },

  async approveSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, { ...signaturePopup(message), labels: ["Agree", "Confirm"] });
  },

  async approveTransaction(context, extensionId) {
    const { clicked } = await approveInPopup(context, extensionId, transactionPopup);
    if (clicked !== "Confirm") {
      await approveInPopup(context, extensionId, {
        contains: /Signature confirmation/i,
        labels: ["Confirm"],
        prepare: unlockIfLocked,
      });
    }
  },

  connectionPopup,

  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/onboarding.html`);

    await page.getByText("Import an existing wallet").click();
    const words = seed.split(/\s+/);
    const inputs = page.locator("input");
    await expect(inputs).toHaveCount(words.length);
    // Bitget now and then rejects the phrase and keeps Confirm disabled; pasting again recovers it
    const confirm = page.getByRole("button", { name: "Confirm" });
    for (let attempt = 1; ; attempt++) {
      await pasteSecret(inputs.first(), seed);
      const enabled = await expect(confirm)
        .toBeEnabled({ timeout: 10_000 })
        .then(() => true)
        .catch(() => false);
      if (enabled) break;
      if (attempt === 3) throw new Error("Bitget did not accept the seed phrase");
    }
    await confirm.click();

    const pins = page.locator('input[type="password"]');
    await expect(pins).toHaveCount(2);
    for (const pin of await pins.all()) await pin.fill(EXTENSION_PASSWORD);
    await page.getByRole("button", { name: "Confirm" }).last().click();

    await expect(page.getByText("Wallet imported")).toBeVisible({ timeout: 90_000 });
    // Requests from sites stay pending until onboarding is closed this way
    await page.getByText("Open wallet").click();
    await page.waitForEvent("close", { timeout: 10_000 }).catch(() => page.close());
  },

  async rejectSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, { ...signaturePopup(message), labels: ["Cancel"] });
  },
  transactionPopup,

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
