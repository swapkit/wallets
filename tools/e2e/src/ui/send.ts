import { expect } from "@playwright/test";
import { assertMaySpend } from "../spending";
import type { Widget } from "./widget";

// The wallet-mode Send screen; only confirm() broadcasts
export class SendForm {
  constructor(readonly widget: Widget) {}

  get screen() {
    return this.widget.drawer;
  }

  get continueButton() {
    return this.screen.getByRole("button", {
      name: /^(Review|Not enough .+|Enter an amount|Add an address to continue|Checking address…|Estimating fee…)$/,
    });
  }

  async open(chainName: string) {
    await this.widget.walletButton.click();
    await this.screen.getByRole("button", { exact: true, name: chainName }).click();
    const address = (await this.screen.getByRole("button", { name: /^Copy address / }).getAttribute("aria-label"))
      ?.replace("Copy address ", "")
      .trim();
    await this.screen.getByRole("button", { exact: true, name: "Send" }).click();
    await expect(this.screen.getByRole("heading", { name: "Send" })).toBeVisible();
    return address ?? "";
  }

  async fill({ amount, recipient }: { amount: string; recipient?: string }) {
    await this.screen.getByRole("textbox", { name: "Amount" }).fill(amount);
    if (recipient !== undefined) await this.screen.getByRole("textbox", { name: "To" }).fill(recipient);
  }

  // Settled once the address is checked and the fee estimated
  async settledButton() {
    await expect(this.continueButton).not.toHaveText(/…$/, { timeout: 30_000 });
    return this.continueButton;
  }

  async reviewedFee() {
    await (await this.settledButton()).click();
    const dialog = this.widget.page.getByRole("dialog", { name: "Confirm send" });
    const fee = await dialog
      .getByRole("listitem")
      .filter({ hasText: /^Network fee/ })
      .textContent();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    return fee?.replace("Network fee", "").trim();
  }

  // Leaves the payment waiting for the wallet, which may still refuse it
  async requestSignature() {
    await (await this.settledButton()).click();
    await this.widget.page
      .getByRole("dialog", { name: "Confirm send" })
      .getByRole("button", { name: "Confirm send" })
      .click();
  }

  // What the widget asks to compare with the screen of the wallet
  async shownForSigning() {
    await expect(this.screen.getByRole("heading", { name: /^Confirm in / })).toBeVisible();
    const text = (await this.screen.textContent()) ?? "";
    const [, recipient = "", amount = "", fee = ""] =
      /approve\.To(\w+?)Amount([\d.]+) [A-Z]+Network fee([\d.]+) /.exec(text) ?? [];
    return { amount, fee, recipient };
  }

  // The keystore wallet proves in the browser, which takes minutes the first time
  async confirm() {
    assertMaySpend();
    await this.requestSignature();
    const outcome = this.screen.getByText("Payment sent").or(this.screen.getByRole("button", { name: "Try again" }));
    await expect(outcome).toBeVisible({ timeout: 10 * 60_000 });
    if (await this.screen.getByRole("button", { name: "Try again" }).isVisible())
      throw new Error(`The send failed: ${await this.screen.textContent()}`);
  }
}
