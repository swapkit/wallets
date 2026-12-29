import { expect, type Page, type Response, test } from "@playwright/test";
import { requireApi, WIDGET_ID, WIDGET_KEY } from "../api";
import { API_URL, USE_DEV_API, WIDGET_URL } from "../env";
import { reportSwap } from "../links";
import { NODE_SETTINGS } from "../rpc";
import { assertMaySpend, assertWithinBudget, readPayUsd } from "../spending";
import type { ConnectedWallet } from "../wallets/launch";

export type WidgetSetup = { chains: string[]; inputAsset: string; modes?: string[]; outputAsset: string };

export type SignedMessage = { address: string; fields: Record<string, string>; scheme: string; signature: string };

export type VerifyInput = { address?: string; fields?: Record<string, string>; message: string; signature: string };

export type StoredTransaction = {
  buyAsset?: string;
  chainId: string;
  hash: string;
  sellAsset: string;
  shieldedDeliveryHash?: string;
  status: string;
};

// Drives the widget the way a user does; every step goes through the visible UI.
export class Widget {
  private walletMode = false;

  constructor(
    readonly page: Page,
    readonly wallet: ConnectedWallet,
  ) {}

  get panel() {
    return this.page.locator("main");
  }

  get swapButton() {
    return this.panel.getByRole("button", { exact: true, name: "Swap" });
  }

  async open(setup: WidgetSetup) {
    await requireApi();

    // The playground reads its settings from localStorage, same as a user who configured it
    this.walletMode = setup.modes?.includes("wallet") ?? false;
    const formValues = {
      devApiUrl: API_URL,
      // Wallet and limit modes only exist in develop mode, which calls devApiUrl whichever API that is
      developMode: USE_DEV_API || this.walletMode || !!setup.modes?.includes("limit"),
      enabledChains: setup.chains,
      enabledWalletOptions: [this.wallet.driver.walletOption],
      inputAsset: setup.inputAsset,
      ...(setup.modes && { modes: setup.modes }),
      outputAsset: setup.outputAsset,
      useApiKeyAuth: false,
      widgetId: WIDGET_ID,
      widgetKey: WIDGET_KEY,
      ...NODE_SETTINGS,
    };
    await this.page.addInitScript((values) => {
      if (!localStorage.getItem("formValues")) localStorage.setItem("formValues", values);
    }, JSON.stringify(formValues));

    await this.page.goto(WIDGET_URL);
    await expect(this.panel.getByText("Pay")).toBeVisible({ timeout: 60_000 });
  }

  get drawer() {
    return this.page.getByRole("dialog");
  }

  // Wallet mode only needs the wallet itself: no quotes, and credentials only for balances
  async openWalletMode(chains: string[], { addressPath = false } = {}) {
    // TON Connect wallets refuse to connect without a dApp manifest; the test serves one
    const manifestUrl = `${WIDGET_URL}/tonconnect-manifest.json`;
    await this.wallet.context.route(manifestUrl, (route) =>
      route.fulfill({ json: { iconUrl: `${WIDGET_URL}/swapkit-emblem.svg`, name: "SwapKit e2e", url: WIDGET_URL } }),
    );
    const formValues = {
      allowDerivationSelection: addressPath,
      devApiUrl: API_URL,
      developMode: true,
      enabledChains: chains,
      enabledWalletOptions: [this.wallet.driver.walletOption],
      integrations: { tonConnect: { manifestUrl } },
      modes: ["swap", "wallet"],
      useApiKeyAuth: false,
      widgetId: WIDGET_ID,
      widgetKey: WIDGET_KEY,
      ...NODE_SETTINGS,
    };
    this.walletMode = true;
    await this.page.addInitScript((values) => {
      if (!localStorage.getItem("formValues")) localStorage.setItem("formValues", values);
    }, JSON.stringify(formValues));

    await this.page.goto(WIDGET_URL);
    await expect(this.panel.getByText("Pay")).toBeVisible({ timeout: 60_000 });
  }

  async connect(...chainNames: string[]) {
    await this.chooseWallet(chainNames);
    await this.wallet.driver.approveConnection(this.wallet.context, this.wallet.extensionId);
    await this.expectConnected();
  }

  // For a wallet that remembers the site and connects without asking
  async reconnect(...chainNames: string[]) {
    await this.chooseWallet(chainNames);
    await this.expectConnected();
  }

  private async chooseWallet(chainNames: string[]) {
    await this.panel.getByRole("button", { name: "Connect wallet" }).first().click();
    const dialog = this.page.getByRole("dialog");

    // Without a chain filter the widget asks the wallet for every chain it supports
    await dialog.getByRole("button", { name: /^Chains/ }).click();
    for (const chainName of chainNames) {
      await this.page.getByPlaceholder("Search chains").fill(chainName);
      await this.page.getByText(chainName, { exact: true }).filter({ visible: true }).last().click();
    }
    await dialog.getByText("Connect wallet", { exact: true }).first().click({ force: true });

    await dialog.getByText(this.wallet.driver.widgetLabel, { exact: true }).first().click();
  }

  private async expectConnected() {
    // Wallet mode has no receive field to wait for; the swap tests keep their original check
    const connected = this.walletMode ? this.walletButton : this.panel.getByText(/Receiving at \w/);
    await expect(connected).toBeVisible({ timeout: 60_000 });
  }

  get walletButton() {
    return this.panel.getByRole("button", {
      name: new RegExp(`^${this.wallet.driver.walletButtonLabel ?? this.wallet.driver.walletOption}\\b`),
    });
  }

  private async openChainMenu(chainName: string) {
    if (await this.drawer.isVisible()) await this.drawer.getByRole("button", { name: "Close" }).click();
    await this.walletButton.click();
    await this.drawer.getByRole("button", { exact: true, name: chainName }).click();

    const copy = this.drawer.getByRole("button", { name: /^Copy address / });
    const address = ((await copy.getAttribute("aria-label")) ?? "").replace("Copy address ", "");
    await this.drawer.getByRole("button", { exact: true, name: "More" }).click();
    return address;
  }

  // What the More menu offers to do with messages
  async listMessageActions(chainName: string) {
    await this.openChainMenu(chainName);
    const actions = this.drawer.getByRole("button", { name: /^(Sign|Verify) message/ });
    await expect(actions.last()).toBeVisible();
    return (await actions.allTextContents()).map((text) => text.match(/^(Sign|Verify) message/)?.[0]);
  }

  async openChainAction(
    chainName: string,
    action: "Sign message" | "Verify message" | "Register .near name" | "Use a .near name",
  ) {
    const address = await this.openChainMenu(chainName);
    await this.drawer.getByRole("button", { name: new RegExp(`^${action}`) }).click();
    await expect(this.drawer.getByRole("heading", { name: action })).toBeVisible();
    return address;
  }

  // Results are on screen for an instant otherwise, too short to be seen in a recording
  async holdForVideo() {
    if (process.env.E2E_VIDEO) await this.page.waitForTimeout(2_000);
  }

  private async requestSignature(chainName: string, message: string) {
    const address = await this.openChainAction(chainName, "Sign message");
    await this.drawer.getByRole("textbox", { name: "Message" }).fill(message);
    await this.drawer.getByRole("button", { exact: true, name: "Sign message" }).click();
    return address;
  }

  // What the widget says once the wallet has refused
  async rejectMessage(chainName: string, message: string) {
    const { context, driver, extensionId } = this.wallet;
    if (!driver.rejectSignature) throw new Error(`${driver.widgetLabel} rejections are not automated yet`);
    await this.requestSignature(chainName, message);
    await driver.rejectSignature(context, extensionId, message);

    const notice = this.drawer.getByRole("note");
    await expect(notice).toBeVisible();
    await this.holdForVideo();
    return (await notice.textContent())?.trim() ?? "";
  }

  async signMessage(chainName: string, message: string): Promise<SignedMessage> {
    const address = await this.requestSignature(chainName, message);
    await this.wallet.driver.approveSignature(this.wallet.context, this.wallet.extensionId, message);

    const heading = this.drawer.getByRole("heading", { name: /^Signature/ });
    await expect(heading).toBeVisible({ timeout: 60_000 });
    const [, scheme = ""] = (await heading.textContent())?.match(/\((.+)\)/) ?? [];
    // The result group shows the signature, then one "Label: value" line per extra field the verifier needs
    const lines = (await heading.locator("xpath=..").locator(".sk-ui-font-mono").allTextContents()).map((l) =>
      l.trim(),
    );
    const [signature = "", ...extra] = lines;
    const fields = Object.fromEntries(
      extra.map((line) => {
        const [label = "", ...value] = line.split(": ");
        return [label, value.join(": ")];
      }),
    );
    await this.holdForVideo();
    return { address, fields, scheme, signature };
  }

  // Fields are keyed by the label the Verify screen shows, e.g. "Domain"
  async verifyMessage(chainName: string, input: VerifyInput) {
    await this.openChainAction(chainName, "Verify message");
    if (input.address !== undefined) await this.drawer.getByLabel("Address", { exact: true }).fill(input.address);
    await this.drawer.getByLabel("Message", { exact: true }).fill(input.message);
    await this.drawer.getByLabel("Signature", { exact: true }).fill(input.signature);
    for (const [label, value] of Object.entries(input.fields ?? {})) {
      await this.drawer.getByLabel(label, { exact: true }).fill(value);
    }
    await this.drawer.getByRole("button", { name: "Verify signature" }).click();

    const verdict = this.drawer.getByRole("status").filter({ hasText: /signature/ });
    await expect(verdict).toBeVisible({ timeout: 60_000 });
    await this.holdForVideo();
    return (await verdict.textContent())?.trim() ?? "";
  }

  // Up to the wallet's signature; what the widget shows next is for the caller to check
  async confirmSwap(amount: string, beforeConfirm?: () => unknown) {
    assertMaySpend();
    await this.quote(amount);
    await expect(this.swapButton).toBeEnabled();
    await this.swapButton.click();
    const confirm = this.page.getByRole("dialog").getByRole("button", { name: "Confirm swap" });
    await expect(confirm).toBeVisible({ timeout: 120_000 });
    assertWithinBudget(await readPayUsd(this.page.getByRole("dialog", { name: "Confirm swap" })));
    await beforeConfirm?.();
    await confirm.click();
    await this.wallet.driver.approveTransaction(this.wallet.context, this.wallet.extensionId);
  }

  async swap(amount: string, beforeConfirm?: () => unknown) {
    const before = await this.storedTransactions();
    await this.confirmSwap(amount, beforeConfirm);

    // The widget records the broadcast hash in its history, which is what the user sees afterwards.
    // Selling ALEO proves in the browser first, which takes minutes
    const failure = this.page.getByText(/^Swap process failed/).first();
    await expect
      .poll(
        async () => {
          if (await failure.isVisible())
            throw new Error(
              `${await failure.textContent()}\nCheck on chain whether it was sent before running it again`,
            );
          return (await this.storedTransactions()).length;
        },
        { timeout: 10 * 60_000 },
      )
      .toBe(before.length + 1);
    const [latest] = await this.storedTransactions();
    if (!latest) throw new Error("The swap was not recorded");
    reportSwap(latest);
    return latest.hash;
  }

  private async quote(amount: string) {
    let answer = "";
    const listen = async (response: Response) => {
      if (/\/quote$/.test(response.url())) answer = await response.text().catch(() => "");
    };
    this.page.on("response", listen);
    await this.panel.getByRole("textbox").first().fill(amount);
    // The Swap button turns enabled before the quote arrives, and clicking it then does nothing
    const quoted = await expect(this.panel.getByText(/^Fees:/))
      .toBeVisible({ timeout: 90_000 })
      .then(() => true)
      .catch(() => false);
    this.page.off("response", listen);
    if (quoted) return;
    // The provider paused the pair: nothing to test, and nothing broken on our side
    test
      .info()
      .skip(/Quoting for this pair is not available/.test(answer), "The provider is not quoting this pair right now");
    throw new Error(`No quote for ${amount}: ${answer.slice(0, 500) || "the API did not answer"}`);
  }

  async storedTransactions() {
    const raw = await this.page.evaluate(() => localStorage.getItem("swapkit-transaction-history"));
    return (raw ? JSON.parse(raw).state.transactions : []) as StoredTransaction[];
  }
}
