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
    // For chains where the seed has two accounts it asks which one to use, and the first is the one the SDK derives
    const created = page.getByText("Account Created!");
    const paths = page.getByText(/^m\/44/).filter({ visible: true });
    await expect(async () => {
      await expect(created.or(paths).first()).toBeVisible();
      if (await created.isVisible()) return;
      await paths.first().click({ timeout: 3_000 });
      const confirm = page.getByRole("button", { exact: true, name: "Import" }).filter({ visible: true }).last();
      await confirm.click({ timeout: 3_000 });
      await expect(created).toBeVisible();
    }).toPass({ timeout: 120_000 });
    await page.close();
  },
  popupPath: "popup.html",
  transactionLabels: ["Approve"],
  unlockedText: /Deposit|Available/,
  walletOption: "KEPLR",
  widgetLabel: "Keplr",
});
