import { expect } from "@playwright/test";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD } from "./types";

export const trust = simpleDriver({
  approveLabels: ["Connect", "Confirm"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/home.html#/onboarding`);
    const boxes = page.locator('[role="checkbox"],input[type="checkbox"]');
    await boxes.first().waitFor({ state: "attached" });
    for (const box of await boxes.all()) await box.click({ force: true });
    await page.getByText("I already have a wallet").click();
    await page.getByRole("button", { exact: true, name: "Password" }).click();
    await page.getByPlaceholder("Min 8 characters").fill(EXTENSION_PASSWORD);
    await page.getByPlaceholder("Password", { exact: true }).fill(EXTENSION_PASSWORD);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByTestId("onboarding-select-import-method-other").click();
    await pasteSecret(page.getByTestId("import-wallet-secret"), seed);

    // A warning about shared phrases covers the form and has to be ticked off first
    const understood = page.getByTestId("accept-import-secret-warning");
    await expect(understood).toBeVisible();
    for (const box of await page.locator('input[type="checkbox"]').all()) await box.click({ force: true });
    await understood.click();
    await page.getByTestId("import-wallet-submit").click();
    await expect(page.getByText(/your wallet is ready/)).toBeVisible({ timeout: 90_000 });
    await page.close();
  },
  popupPath: "popup.html",
  transactionLabels: ["Confirm", "Approve", "Switch", "Connect"],
  unlockedText: "Receive",
  walletOption: "TRUSTWALLET_WEB",
  widgetLabel: "Trust Wallet",
});
