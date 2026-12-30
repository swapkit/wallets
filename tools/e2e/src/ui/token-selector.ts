import { expect } from "@playwright/test";
import type { Widget } from "./widget";

const CHAIN_IDS: Record<string, string> = { Base: "BASE", Ethereum: "ETH" };

type Side = "Pay" | "Receive";
export type TokenRow = { contract?: string; key: string; verified: boolean };
type ListedToken = { identifier: string };

// "BASE.USDC-0x833..." and the row of that contract on Base share one key
export const tokenKey = (chain: string, contract = "") => `${chain}:${contract}`.toLowerCase();

export class TokenSelector {
  constructor(private readonly widget: Widget) {}

  get dialog() {
    return this.widget.page.getByRole("dialog", { name: "Select token" });
  }

  get rows() {
    return this.dialog.locator("h3 + div > *");
  }

  // The lists the widget itself downloads, so the screen is compared with the same answer. Call it before opening the widget
  async listed(filter: "category=rwa" | "category=stablecoin" | "isVerified=true") {
    const response = await this.widget.page.waitForResponse(
      (answer) => answer.url().includes("/tokens?") && answer.url().includes(filter) && answer.ok(),
      { timeout: 60_000 },
    );
    const { tokens }: { tokens: ListedToken[] } = await response.json();
    return new Set(
      tokens.map(({ identifier }) =>
        tokenKey(identifier.split(".")[0] ?? "", /0x[0-9a-f]{40}$/i.exec(identifier)?.[0] ?? ""),
      ),
    );
  }

  selected(side: Side) {
    const label = this.widget.panel.getByText(side, { exact: true });
    return label.locator("xpath=following-sibling::div[1]").getByRole("button").first();
  }

  async open(side: Side) {
    await this.selected(side).click();
    await expect(this.dialog).toBeVisible();
  }

  async close() {
    await this.dialog.getByRole("button", { name: "Close" }).click();
    await expect(this.dialog).toBeHidden();
  }

  async search(query: string) {
    await this.dialog.getByPlaceholder("Search by name, symbol or address").fill(query);
  }

  async filterChain(name: string) {
    await this.dialog.locator("button[aria-pressed]").filter({ hasText: name }).click();
  }

  tab(name: "All" | "RWA" | "Stablecoins") {
    return this.dialog.getByRole("tab", { exact: true, name });
  }

  row(contract: string) {
    return this.rows.filter({ has: this.widget.page.locator(`a[href$="${contract}" i]`) });
  }

  async read(): Promise<TokenRow[]> {
    const rows = await this.rows.evaluateAll((elements) =>
      elements.map((element) => ({
        contract: /0x[0-9a-f]{40}/i.exec(element.querySelector("a")?.href ?? "")?.[0],
        label: element.getAttribute("aria-label") ?? element.querySelector("button")?.getAttribute("aria-label") ?? "",
        verified: !!element.querySelector('[aria-label="Verified token"]'),
      })),
    );
    return rows.map(({ contract, label, verified }) => {
      const chain = label.slice(label.lastIndexOf(" on ") + 4);
      return { contract, key: tokenKey(CHAIN_IDS[chain] ?? chain, contract), verified };
    });
  }
}
