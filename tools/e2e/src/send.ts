import { expect } from "@playwright/test";
import type { Widget } from "./widget";

type FakeBalance = { identifier: string; value: string; decimal: number };

// Serves fixed balances for one chain in place of the SwapKit API, so a send can be checked without holding funds
export async function fakeBalances(widget: Widget, chain: string, balances: FakeBalance[]) {
  const json = balances.map(({ decimal, identifier, value }) => {
    const ticker = identifier.split(".")[1]?.split("-")[0] ?? identifier;
    return { chain, decimal, identifier, symbol: ticker, ticker, value };
  });
  await widget.page.route(new RegExp(`/balance\\?chain=${chain}&`), (route) => route.fulfill({ json }));
}

// The wallet-mode Send screen, up to the confirmation dialog; nothing is ever confirmed here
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

  async chooseAsset(ticker: string) {
    await this.screen.getByTitle("Choose asset").click();
    await this.screen.getByRole("button", { name: new RegExp(`^${ticker}\\b`) }).click();
    await expect(this.screen.getByRole("heading", { name: "Send" })).toBeVisible();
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
}
