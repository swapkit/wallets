import { expect, type Locator } from "@playwright/test";
import type { Chain } from "@swapkit/helpers";
import { approveInPopup, type PopupMatch } from "../popup";
import type { Widget } from "./widget";

// The widget's wallet mode: the drawer with every connected chain, and one screen per chain
export class WalletMode {
  constructor(readonly widget: Widget) {}

  get drawer(): Locator {
    return this.widget.drawer.filter({ has: this.widget.page.getByRole("heading") });
  }

  get connectButton() {
    return this.widget.panel.getByRole("button", { name: "Connect wallet" }).first();
  }

  // Asks for every chain at once, as a user who sets no chain filter does
  async connectAllChains() {
    const { context, driver, extensionId } = this.widget.wallet;
    // Connect can be pressed before the SDK has loaded, and then it fails
    await expect.poll(async () => (await this.widgetState()).isReady, { timeout: 60_000 }).toBe(true);
    await this.connectButton.click();
    // Extensions reach the page a moment after it loads; a user sees them listed as installed by then
    if (extensionId) await expect(this.widget.page.getByText("Installed", { exact: true }).first()).toBeVisible();
    await this.widget.page.getByRole("dialog").getByText(driver.widgetLabel, { exact: true }).first().click();

    if (!driver.connectionPopup) await driver.approveConnection(context, extensionId);
    else await this.approveUntilConnected(driver.connectionPopup);
    await expect(this.widget.walletButton).toBeVisible({ timeout: 60_000 });
  }

  // Wallets ask once per chain family, and a site they already know may not be asked at all
  private async approveUntilConnected(popup: PopupMatch) {
    const { context, extensionId } = this.widget.wallet;
    const dialog = this.widget.page.getByRole("dialog");
    const refused = this.widget.page.getByText("Failed to connect your wallet").locator("xpath=..");
    const deadline = Date.now() + 4 * 60_000;
    while (await dialog.isVisible()) {
      if (await refused.isVisible()) throw new Error(`The widget says: ${await refused.textContent()}`);
      if (Date.now() > deadline) throw new Error("The wallet never finished connecting");
      await approveInPopup(context, extensionId, { ...popup, timeoutMs: 3000 }).catch(() => {});
    }
  }

  async refresh() {
    await this.openHome();
    const button = this.drawer.getByRole("button", { exact: true, name: "Refresh" });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button).toBeEnabled({ timeout: 60_000 });
    await expect(this.widget.page.getByText(/^Failed to refresh balances/)).toBeHidden();
  }

  async disconnect() {
    await this.openHome();
    await this.drawer.getByRole("button", { exact: true, name: "Disconnect" }).click();
    await expect(this.connectButton).toBeVisible();
    await expect(this.widget.walletButton).toBeHidden();
  }

  async openHome() {
    const home = this.drawer.getByRole("heading", { exact: true, name: "Wallets" });
    if (await home.isVisible()) return;
    // Some screens have no way back, so the drawer is closed and opened again
    if (await this.drawer.isVisible()) await this.drawer.getByRole("button", { name: "Close" }).click();
    await expect(this.drawer).toBeHidden();
    await this.widget.walletButton.click();
    await expect(home).toBeVisible();
  }

  async hasChain(chainName: string) {
    await this.openHome();
    return this.drawer.getByRole("button", { exact: true, name: chainName }).isVisible();
  }

  async openChain(chainName: string) {
    await this.openHome();
    await this.drawer.getByRole("button", { exact: true, name: chainName }).click({ timeout: 10_000 });
    await expect(this.drawer.getByRole("heading", { exact: true, name: chainName })).toBeVisible();
  }

  // The large amount on a chain's screen, e.g. 0.5 for "0.5 ETH"
  async shownBalance() {
    const text =
      (await this.drawer
        .getByText(/^[\d.,]+ \S+$/)
        .first()
        .textContent()) ?? "";
    return Number(text.replaceAll(",", "").split(" ")[0]);
  }

  private widgetState() {
    return this.widget.page.evaluate((option) => {
      const { __swapkit_store__: store } = globalThis as unknown as {
        __swapkit_store__?: { getState: () => { swapKit: unknown; walletChainsMap: Record<string, Chain[]> } };
      };
      const state = store?.getState();
      return { chains: state?.walletChainsMap[option] ?? [], isReady: !!state?.swapKit };
    }, this.widget.wallet.driver.walletOption);
  }

  // The chains the widget offers for this wallet, known once its connector has loaded
  async offeredChains() {
    await expect.poll(async () => (await this.widgetState()).chains.length, { timeout: 60_000 }).toBeGreaterThan(0);
    return (await this.widgetState()).chains;
  }

  // Moves the chain to its next account and returns the path and address the widget shows for it
  async switchToNextAccount() {
    await this.drawer.getByRole("button", { exact: true, name: "More" }).click();
    await this.drawer.getByRole("button", { name: /^Address path/ }).click();
    await this.drawer.getByRole("button", { name: /^Increase / }).click();
    await this.drawer.getByRole("button", { name: "Review switch" }).click();
    const path = ((await this.drawer.getByText(/^m\//).first().textContent()) ?? "").trim();
    const password = this.drawer.getByLabel("Keystore password");
    await this.widget.wallet.driver.enterPassword?.(password);
    await this.drawer.getByRole("button", { exact: true, name: "Switch" }).click();
    await expect(this.drawer.getByRole("heading", { name: "Address switched" })).toBeVisible({ timeout: 60_000 });
    await this.drawer.getByRole("button", { name: /^Back to / }).click();
    return { address: await this.shownAddress(), path };
  }

  async moreActions() {
    const more = this.drawer.getByRole("button", { exact: true, name: "More" });
    if (!(await more.isVisible())) return "none";
    await more.click();
    await expect(this.drawer.getByRole("heading", { name: / actions$/ })).toBeVisible();
    const titles = await this.drawer
      .getByRole("button", { name: /./ })
      .locator("span span:first-child")
      .allTextContents();
    await this.drawer.getByRole("button", { name: "Back" }).click();
    return titles.join(", ");
  }

  async shownAddress() {
    const label = await this.drawer.getByRole("button", { name: /^Copy address / }).getAttribute("aria-label");
    return (label ?? "").replace("Copy address ", "");
  }
}
