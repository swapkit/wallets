import { expect, type Page } from "@playwright/test";
import { approveInPopup, escapeRegExp } from "../popup";
import { pasteSecret } from "../seed";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

// Chosen inside the page, because a word named in a locator ends up in the report
function pickPasted(page: Page, field: string) {
  return page.getByRole("option").evaluateAll((options, selector) => {
    const { value } = document.querySelector(selector) as HTMLInputElement;
    const match = (options as HTMLElement[]).find((option) => option.textContent?.trim() === value);
    match?.click();
    return !!match;
  }, field);
}

export const eternl: WalletDriver = {
  async approveConnection(context, extensionId) {
    await approveInPopup(context, extensionId, { contains: /Connect to/, labels: ["Grant access"] });
  },

  async approveSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, {
      contains: new RegExp(escapeRegExp(message)),
      labels: ["Sign"],
      async prepare(page) {
        const password = page.locator("#passwordInput");
        if (await password.isVisible().catch(() => false)) await password.fill(EXTENSION_PASSWORD);
      },
    });
  },

  approveTransaction: () => Promise.reject(new Error("Eternl transactions are not automated yet")),

  async importSeed(context, extensionId, seed) {
    const words = seed.split(" ");
    const page = await context.newPage();
    // The password form ends below the fold, where its button cannot be pressed
    await page.setViewportSize({ height: 1300, width: 1280 });
    await page.goto(`chrome-extension://${extensionId}/index.html`);
    await page.getByRole("button", { name: "Start setup" }).click();
    await page.locator("#modelSetupSettingsBtnNext").click();
    await page.getByRole("button", { name: "Skip" }).click();

    const terms = page.locator('input[type="checkbox"]');
    await expect(terms).toHaveCount(3);
    // Ticks made while the dialog slides in are lost
    await page.waitForTimeout(1500);
    for (const box of await terms.all()) await box.check({ force: true });
    await page.getByRole("button", { name: "Confirm" }).click();

    const next = page.locator("#modelRestoreWalletBtnNext");
    await page.getByRole("button", { name: /^Enter a Seed-phrase/ }).click();
    await page.getByRole("button", { name: new RegExp(`^${words.length}-word phrase`) }).click();
    // A word only counts once it is picked from the list
    for (const [index, word] of words.entries()) {
      const field = page.locator(`#word${index}`);
      await pasteSecret(field, word);
      await expect.poll(() => pickPasted(page, `#word${index}`)).toBe(true);
    }
    await next.click();
    await page.getByText("Number of accounts").waitFor();
    await next.click();
    await page.locator("#walletName").fill("e2e");
    await next.click();
    await page.locator("#password").fill(EXTENSION_PASSWORD);
    await page.locator("#passwordConfirm").fill(EXTENSION_PASSWORD);
    await page.locator("#passwordConfirm").press("Enter");
    await expect(page.getByRole("button", { exact: true, name: "Receive" }).first()).toBeVisible({ timeout: 60_000 });
    await page.close();
  },

  async rejectSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, { contains: new RegExp(escapeRegExp(message)), labels: ["Cancel"] });
  },

  // It has no lock, but its request windows stay at 90% until the app has loaded once after a restart
  async unlock(context, extensionId) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/index.html`);
    await expect(page.getByRole("button", { exact: true, name: "Receive" }).first()).toBeVisible({ timeout: 60_000 });
    await page.close();
  },
  walletButtonLabel: "eternl",
  walletOption: "CIP30",
  widgetLabel: "eternl",
};
