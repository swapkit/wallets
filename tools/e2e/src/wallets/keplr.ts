import { expect } from "@playwright/test";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD } from "./types";

export const keplr = simpleDriver({
  approveLabels: ["Approve"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/register.html`);
    await page.getByRole("button", { name: "Import an existing wallet" }).click();
    await page.getByRole("button", { name: "Use recovery phrase or private key" }).click();
    await pasteSecret(page.locator("input:visible").first(), seed);
    await page.getByRole("button", { exact: true, name: "Import" }).click();
    await page.getByPlaceholder(/^e\.g\. Trading/).fill("SwapKit e2e");
    for (const field of await page.getByPlaceholder("At least 8 characters in length").all())
      await field.fill(EXTENSION_PASSWORD);
    await page.getByRole("button", { exact: true, name: "Next" }).click();
    await page.getByRole("button", { exact: true, name: "Save" }).click({ timeout: 60_000 });
    // Some runs also ask which Secret Network path to use, a chain the widget does not offer
    const created = page.getByText("Account Created!");
    const choosePath = page.getByText("Select Account Derivation Path").filter({ visible: true });
    await expect(created.or(choosePath).first()).toBeVisible({ timeout: 120_000 });
    if (await choosePath.isVisible()) {
      await page.getByText("SCRT", { exact: true }).filter({ visible: true }).first().click();
      await page.getByRole("button", { exact: true, name: "Import" }).filter({ visible: true }).last().click();
    }
    await expect(created).toBeVisible({ timeout: 60_000 });
    await page.close();
  },
  popupPath: "popup.html",
  transactionLabels: ["Approve"],
  unlockedText: /Deposit|Available/,
  walletOption: "KEPLR",
  widgetLabel: "Keplr",
});
