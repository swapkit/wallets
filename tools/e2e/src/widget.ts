import { expect, type Page } from "@playwright/test";
import { USE_DEV_API, WIDGET_URL } from "./env";
import type { ExtensionWallet } from "./fixtures";

export type WidgetSetup = { chains: string[]; inputAsset: string; outputAsset: string; wallets: string[] };

type StoredTransaction = { hash: string; sellAsset: string; status: string };

// Drives the widget the way a user does; every step goes through the visible UI.
export class Widget {
  constructor(
    readonly page: Page,
    readonly wallet: ExtensionWallet,
  ) {}

  get panel() {
    return this.page.locator("main");
  }

  get swapButton() {
    return this.panel.getByRole("button", { exact: true, name: "Swap" });
  }

  async open(setup: WidgetSetup) {
    const apiKey = process.env.SWAPKIT_API_KEY;
    if (!apiKey) throw new Error("Set SWAPKIT_API_KEY so the widget can fetch balances and quotes");

    // The playground reads its settings from localStorage, same as a user who configured it
    const formValues = {
      apiKey,
      developMode: USE_DEV_API,
      enabledChains: setup.chains,
      enabledWalletOptions: setup.wallets,
      inputAsset: setup.inputAsset,
      outputAsset: setup.outputAsset,
      useApiKeyAuth: true,
    };
    await this.page.addInitScript((values) => {
      if (!localStorage.getItem("formValues")) localStorage.setItem("formValues", values);
    }, JSON.stringify(formValues));

    await this.page.goto(WIDGET_URL);
    await expect(this.panel.getByText("Pay")).toBeVisible({ timeout: 60_000 });
  }

  async connect(chainName: string) {
    await this.panel.getByRole("button", { name: "Connect wallet" }).first().click();
    const dialog = this.page.getByRole("dialog");

    // Without a chain filter the widget asks the wallet for every chain it supports
    await dialog.getByRole("button", { name: /chains/i }).click();
    await this.page.getByPlaceholder("Search chains").fill(chainName);
    await this.page.getByText(chainName, { exact: true }).filter({ visible: true }).last().click();
    await dialog.getByText("Connect wallet", { exact: true }).first().click({ force: true });

    await dialog.getByText(this.wallet.driver.widgetLabel, { exact: true }).first().click();
    await this.wallet.driver.approveConnection(this.wallet.context, this.wallet.extensionId);

    await expect(this.panel.getByText(/Receiving at 0x/)).toBeVisible({ timeout: 60_000 });
  }

  async swap(amount: string) {
    await this.panel.getByRole("textbox").first().fill(amount);
    // The Swap button turns enabled before the quote arrives, and clicking it then does nothing
    await expect(this.panel.getByText(/^Fees:/)).toBeVisible({ timeout: 90_000 });
    await expect(this.swapButton).toBeEnabled();

    const before = await this.storedTransactions();
    await this.swapButton.click();
    await this.page.getByRole("dialog").getByRole("button", { name: "Confirm swap" }).click({ timeout: 120_000 });
    await this.wallet.driver.approveTransaction(this.wallet.context, this.wallet.extensionId);

    // The widget records the broadcast hash in its history, which is what the user sees afterwards
    await expect
      .poll(async () => (await this.storedTransactions()).length, { timeout: 120_000 })
      .toBe(before.length + 1);
    const [latest] = await this.storedTransactions();
    if (!latest) throw new Error("The swap was not recorded");
    return latest.hash;
  }

  async storedTransactions() {
    const raw = await this.page.evaluate(() => localStorage.getItem("swapkit-transaction-history"));
    return (raw ? JSON.parse(raw).state.transactions : []) as StoredTransaction[];
  }
}
