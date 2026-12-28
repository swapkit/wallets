import { expect, type Page } from "@playwright/test";
import { pasteSecret } from "../seed";
import { simpleDriver } from "./simple";
import { EXTENSION_PASSWORD } from "./types";

export const phantom = simpleDriver({
  approveLabels: ["Connect"],
  async importSeed(context, extensionId, seed) {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/onboarding.html`);
    await page.getByText("I Already Have a Wallet").click();
    await page.getByText("Import Recovery Phrase").click();
    await pasteSecret(page.getByTestId("secret-recovery-phrase-word-input-0"), seed);
    const submit = page.getByTestId("onboarding-form-submit-button");
    await submit.click();
    await expect(page.getByText(/^We found/)).toBeVisible({ timeout: 60_000 });
    await submit.click();
    for (const placeholder of ["Password", "Confirm Password"])
      await page.getByPlaceholder(placeholder, { exact: true }).fill(EXTENSION_PASSWORD);
    // A tick made while the screen slides in is lost
    await expect(async () => {
      await page.getByTestId("onboarding-form-terms-of-service-checkbox").click({ force: true });
      await expect(submit).toBeEnabled({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await submit.click();
    // The wallet is ready here; the username that comes next would register one with Phantom
    await expect(page.getByText("Choose a username")).toBeVisible({ timeout: 60_000 });
    await page.close();
  },
  popupPath: "popup.html",
  transactionLabels: ["Confirm"],
  unlockedText: "Receive",
  walletOption: "PHANTOM",
  widgetLabel: "Phantom",
});

// Without its server Phantom cannot reach Ethereum and blocks Solana as unsafe, so nothing can be sent
export function phantomServerAnswers(page: Page) {
  return page.evaluate(() => {
    const { phantom } = window as unknown as {
      phantom: { ethereum: { request: (request: { method: string; params: unknown[] }) => Promise<unknown> } };
    };
    return phantom.ethereum.request({ method: "eth_getBlockByNumber", params: ["latest", false] }).then(
      (block) => !!block,
      () => false,
    );
  });
}
