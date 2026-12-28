import { expect } from "@playwright/test";
import { reportTransaction } from "../links";
import { assertMaySpend } from "../spending";
import type { Widget } from "./widget";

// The two .near name screens of wallet mode. Names are written without ".near"; only register() broadcasts
export class NearNames {
  constructor(readonly widget: Widget) {}

  get screen() {
    return this.widget.drawer;
  }

  get nameField() {
    return this.screen.getByLabel("Name", { exact: true });
  }

  openRegister() {
    return this.widget.openChainAction("NEAR", "Register .near name");
  }

  async register(name: string, { simulated = false } = {}) {
    if (!simulated) assertMaySpend();
    await this.nameField.fill(name);
    await this.screen.getByRole("button", { name: `Register ${name}.near` }).click();
    await expect(this.screen.getByRole("heading", { name: "Name registered" })).toBeVisible({ timeout: 2 * 60_000 });
    await this.widget.holdForVideo();
    return simulated ? "" : this.sentHash();
  }

  async sentHash() {
    const href = (await this.screen.getByRole("link").getAttribute("href")) ?? "";
    reportTransaction(href);
    return href.split("/").pop() ?? "";
  }

  async switchTo(name: string, outcome: string, password?: string) {
    await this.widget.openChainAction("NEAR", "Use a .near name");
    await this.nameField.fill(name);
    await this.submitPassword(`Use ${name}.near`, outcome, password);
  }

  async switchBack() {
    await this.widget.openChainAction("NEAR", "Use a .near name");
    await this.submitPassword("Use my original account", "Back to your original account");
  }

  private async submitPassword(button: string, outcome: string, password?: string) {
    const field = this.screen.getByLabel("Keystore password");
    try {
      if (password) await field.fill(password);
      else await this.widget.wallet.driver.enterPassword?.(field);
      // A typed password is sent with Enter, the rest with the button, so both ways are covered
      if (password) await field.press("Enter");
      else await this.screen.getByRole("button", { name: button }).click();
      await expect(this.screen.getByText(outcome)).toBeVisible({ timeout: 60_000 });
      await this.widget.holdForVideo();
    } finally {
      // A failed test saves the text of every field on the page
      if (await field.isVisible()) await field.fill("");
    }
  }
}
