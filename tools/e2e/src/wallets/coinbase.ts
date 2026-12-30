import { expect } from "@playwright/test";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD } from "./types";

const POPUP_PATH = "index.html?inPageRequest=false";

export const coinbase = simpleDriver({
  approveLabels: ["Connect"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/${POPUP_PATH}`);
    await page.getByTestId("btn-import-existing-wallet").click();
    await page.getByTestId("btn-import-recovery-phrase").click();
    // A warning about shared phrases covers the form
    await page.getByRole("button", { name: "Acknowledge" }).click();
    await pasteSecret(page.getByTestId("secret-input"), seed);
    await page.getByTestId("btn-import-wallet").click();
    for (const field of ["setPassword", "setPasswordVerify"]) await page.getByTestId(field).fill(EXTENSION_PASSWORD);
    await page.getByTestId("terms-and-privacy-policy").click({ force: true });
    await page.getByTestId("btn-password-continue").click();
    await expect(page.getByTestId("wallet-balance")).toBeVisible({ timeout: 60_000 });
    await page.close();
  },
  popupPath: POPUP_PATH,
  transactionLabels: ["Confirm", "Switch network", "Approve"],
  unlockedText: "Receive",
  walletOption: "COINBASE_WEB",
  widgetLabel: "Coinbase",
});
