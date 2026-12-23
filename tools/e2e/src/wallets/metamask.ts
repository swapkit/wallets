import { expect } from "@playwright/test";
import { approveInPopup, escapeRegExp, unlockIfLocked } from "../popup";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD, type WalletDriver } from "./types";

const signaturePopup = (message: string, label: "Confirm" | "Cancel") => ({
  contains: new RegExp(`Sign message[^]*${escapeRegExp(message)}`),
  labels: [label],
  mouse: true,
  prepare: unlockIfLocked,
});

const driver = simpleDriver({
  approveLabels: ["Connect", "Confirm"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/home.html#/onboarding/welcome`);
    await page.getByText("I have an existing wallet").click({ timeout: 60_000 });
    await page.getByText("Import using Secret Recovery Phrase").click();
    await pasteSecret(page.locator("textarea,input").last(), seed);
    await page.getByText("Continue", { exact: true }).click();
    const passwords = page.locator('input[type="password"]');
    await expect(passwords).toHaveCount(2);
    for (const field of await passwords.all()) await field.fill(EXTENSION_PASSWORD);
    await page.locator('input[type="checkbox"]').click({ force: true });
    await page.locator("button").last().click();
    await page.getByText("Maybe later").click({ timeout: 60_000 });
    await expect(page.getByText("Help us improve MetaMask")).toBeVisible();
    await page.locator("button").last().click();
    await page.getByText("Open wallet").click({ timeout: 60_000 });
    // The wallet opens in a side panel or in this same tab
    await expect
      .poll(
        async () => {
          for (const tab of context.pages())
            if (await tab.getByText("Receive", { exact: true }).first().isVisible()) return true;
          return false;
        },
        { timeout: 120_000 },
      )
      .toBe(true);
    // MetaMask persists the new wallet a little after onboarding ends; closing earlier loses it on restart
    await page.waitForTimeout(15_000);
    await page.close();
  },
  popupPath: "sidepanel.html",
  staysOpen: true,
  transactionLabels: ["Confirm", "Approve"],
  unlockedText: "Receive",
  walletOption: "METAMASK",
  widgetLabel: "MetaMask",
});

export const metamask: WalletDriver = {
  ...driver,
  async approveSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, signaturePopup(message, "Confirm"));
  },
  async rejectSignature(context, extensionId, message) {
    await approveInPopup(context, extensionId, signaturePopup(message, "Cancel"));
  },
};
