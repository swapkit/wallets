import { expect } from "@playwright/test";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD } from "./types";

export const tronlink = simpleDriver({
  approveLabels: ["Connect"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup/popup.html`);
    await page.getByText("Import Wallet", { exact: true }).click();
    const agree = page.getByText("I agree, no more reminders");
    await expect(page.getByText("Privacy Policy effective date")).toBeVisible({ timeout: 30_000 });
    // The button to accept only shows up once the agreement is scrolled to its end
    await expect(async () => {
      await page.locator("div").evaluateAll((areas) => {
        for (const area of areas) area.scrollTop = area.scrollHeight;
      });
      await expect(agree).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await agree.click();
    await pasteSecret(page.locator("textarea"), seed);
    await page.getByText("Next", { exact: true }).click();
    for (const placeholder of ["Enter a password", "Enter the password again"])
      await page.getByPlaceholder(placeholder, { exact: true }).fill(EXTENSION_PASSWORD);
    await page.getByText("Import Mnemonic", { exact: true }).click();
    await page.getByRole("button", { name: "Confirm" }).click({ timeout: 60_000 });
    await page.close();
  },
  popupPath: "popup/popup.html",
  transactionLabels: ["Sign", "Confirm", "Approve"],
  unlockedText: "Receive",
  walletOption: "TRONLINK",
  widgetLabel: "TronLink",
});
