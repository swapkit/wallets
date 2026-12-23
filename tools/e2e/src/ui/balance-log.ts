import type { Page } from "@playwright/test";
import { widgetAuthHeaders } from "../api";
import { API_URL } from "../env";

type ApiBalance = { value: string };

// What the SwapKit API answered for each balance the widget asked for
export class BalanceLog {
  private answers = new Map<string, Promise<{ gas: number; status: number }>>();
  requests = 0;

  constructor(private page: Page) {
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (!url.pathname.endsWith("/balance") || response.request().method() !== "GET") return;
      this.requests++;
      const { address, chain } = Object.fromEntries(url.searchParams);
      const read = response.ok() ? response.json().catch(() => []) : Promise.resolve([]);
      this.answers.set(
        `${chain}:${address}`,
        read.then(([gas]: ApiBalance[]) => ({ gas: Number(gas?.value ?? 0), status: response.status() })),
      );
    });
  }

  // Some chains are read from their own node, so the API is asked here through the browser
  of(chain: string, address: string) {
    const seen = this.answers.get(`${chain}:${address}`);
    return seen ?? this.ask(chain, address);
  }

  // The balance right now
  async fresh(chain: string, address: string) {
    const { gas, status } = await this.ask(chain, address);
    if (status !== 200) throw new Error(`The API answered ${status} for the ${chain} balance`);
    return gas;
  }

  private async ask(chain: string, address: string) {
    const response = await this.page.request.get(`${API_URL}/balance`, {
      headers: await widgetAuthHeaders(),
      params: { address, chain },
    });
    const [gas] = response.ok() ? ((await response.json()) as ApiBalance[]) : [];
    return { gas: Number(gas?.value ?? 0), status: response.status() };
  }
}
