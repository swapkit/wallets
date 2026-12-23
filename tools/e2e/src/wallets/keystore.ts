import { expect, type Locator } from "@playwright/test";
import { loadKeystore } from "../seed";
import type { WalletDriver } from "./types";

// Typed through the DOM so the password never shows up in step titles or reports
async function enterSecret(target: Locator, password: string) {
  await target.evaluate((input, value) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setValue?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, password);
}

// The keystore wallet lives in the widget itself: connecting unlocks a keystore file, and it signs without prompts.
export function createKeystoreDriver(getKeystore = loadKeystore): WalletDriver {
  let connectedPassword = "";
  return {
    async approveConnection(context) {
      const page = context.pages().at(-1);
      if (!page) throw new Error("No widget page to unlock the keystore in");
      const dialog = page.getByRole("dialog").filter({ hasText: "Connect keystore wallet" });
      const { json, password } = await getKeystore();
      connectedPassword = password;
      // Traces keep uploaded files and typed values, so nothing is recorded until the wallet is unlocked
      await context.tracing.stopChunk().catch(() => {});

      await dialog
        .locator('input[type="file"]')
        .setInputFiles({ buffer: Buffer.from(json), mimeType: "application/json", name: "e2e-keystore.json" });
      await dialog.getByRole("button", { name: "Continue" }).click();
      await enterSecret(page.getByPlaceholder("Enter keystore password..."), password);
      await dialog.getByRole("button", { name: "Connect Wallet" }).click();
      await expect(dialog.getByText("Wallet Connected Successfully!")).toBeVisible({ timeout: 120_000 });
      await dialog.getByRole("button", { name: "Done" }).click();
      await expect(dialog).toBeHidden();
      await context.tracing.startChunk().catch(() => {});
    },
    async approveSignature() {},
    async approveTransaction() {},
    enterPassword: (input) => enterSecret(input, connectedPassword),
    async importSeed() {},
    async unlock() {},
    walletOption: "KEYSTORE",
    widgetLabel: "Keystore",
  };
}
