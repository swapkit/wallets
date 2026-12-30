import { expect } from "@playwright/test";
import { assertMaySpend, assertWithinSendLimits } from "../spending";
import type { Widget } from "./widget";

type Confirmation = { amount?: string; maxFeeUsd?: number; recipient: string };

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

  // Another asset than the network's coin, by its ticker
  async chooseToken(ticker: string) {
    await this.screen.getByTitle("Choose asset").click();
    await this.screen.getByRole("button", { name: ticker }).click();
    await expect(this.screen.getByTitle("Choose asset")).toContainText(ticker);
  }

  async fillMax(recipient: string) {
    await this.screen.getByRole("button", { exact: true, name: "Max" }).click();
    await this.screen.getByRole("textbox", { name: "To" }).fill(recipient);
  }

  private get review() {
    return this.widget.page.getByRole("dialog", { name: "Confirm send" });
  }

  // What the user is asked to confirm. The fee is null while the widget cannot tell it
  private async readReview() {
    await expect(this.review).toBeVisible();
    const row = (label: RegExp) => this.review.getByRole("listitem").filter({ hasText: label });
    const feeText = ((await row(/^Network fee/).textContent()) ?? "").replace("Network fee", "").trim();
    const fee = feeText.startsWith("Free") ? 0 : readNumber(/^[\d.,]+/.exec(feeText)?.[0]);
    return {
      amount: await this.review.getByRole("textbox").inputValue(),
      amountUsd: readUsd(((await this.review.textContent()) ?? "").split("Recipient")[0]),
      fee,
      feeText,
      feeUsd: fee === 0 ? 0 : readUsd(feeText),
      recipient:
        (await row(/^Recipient/)
          .locator("[title]")
          .getAttribute("title")) ?? "",
    };
  }

  async reviewedFee() {
    await (await this.settledButton()).click();
    const { feeText } = await this.readReview();
    await this.review.getByRole("button", { name: "Close" }).click();
    await expect(this.review).toBeHidden();
    return feeText;
  }

  private async confirmReview({ amount, maxFeeUsd, recipient }: Confirmation) {
    await (await this.settledButton()).click();
    const reviewed = await this.readReview();
    expect(reviewed.recipient, "recipient in the review").toBe(recipient);
    if (amount) expect(Number(reviewed.amount), "amount in the review").toBe(Number(amount));
    // Without a price only a known amount goes on, never Max. A fee the widget cannot tell counts as 1 USD
    const amountUsd = reviewed.amountUsd ?? (amount ? 0 : Number.NaN);
    assertWithinSendLimits({ amountUsd, feeUsd: reviewed.feeUsd ?? 1, maxFeeUsd });
    await this.review.getByRole("button", { name: "Confirm send" }).click();
    return reviewed;
  }

  // Asks the wallet to sign and lets `reject` refuse it there, so nothing is sent. Returns what the widget says
  async confirmAndReject(confirmation: Confirmation, reject: () => Promise<void>) {
    await this.confirmReview(confirmation);
    await reject();
    await expect(this.screen.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 60_000 });
    return (await this.screen.textContent()) ?? "";
  }

  // The keystore wallet proves in the browser, which takes minutes the first time
  async confirm(confirmation: Confirmation) {
    assertMaySpend();
    const reviewed = await this.confirmReview(confirmation);
    const outcome = this.screen.getByText("Payment sent").or(this.screen.getByRole("button", { name: "Try again" }));
    await expect(outcome).toBeVisible({ timeout: 10 * 60_000 });
    if (await this.screen.getByRole("button", { name: "Try again" }).isVisible())
      throw new Error(`The send failed: ${await this.screen.textContent()}`);
    return reviewed;
  }
}

const readNumber = (text?: string) => (text ? Number(text.replaceAll(",", "")) : null);
const readUsd = (text = "") => readNumber(/\$([\d.,]+)/.exec(text)?.[1]);
