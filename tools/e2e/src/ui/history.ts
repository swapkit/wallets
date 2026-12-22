import type { StoredTransaction, Widget } from "./widget";

const UNIT_SECONDS = { day: 86_400, hour: 3_600, minute: 60, second: 1 };

export class History {
  constructor(private readonly widget: Widget) {}

  // Fills the history of a browser that has none, as if these swaps had been made in it
  seed(swaps: Pick<StoredTransaction, "buyAsset" | "hash" | "sellAsset">[]) {
    const transactions = swaps.map((swap) => ({
      ...swap,
      chainId: "1",
      id: `${swap.hash}-1`,
      status: "pending",
      timestamp: Date.now(),
      type: "swap",
    }));
    return this.widget.page.addInitScript(
      (value) => {
        if (!localStorage.getItem("swapkit-transaction-history"))
          localStorage.setItem("swapkit-transaction-history", value);
      },
      // Activity only lists limit orders until its filters are cleared
      JSON.stringify({ state: { activityStatuses: [], activityTypes: [], transactions }, version: 0 }),
    );
  }

  open() {
    return this.widget.panel.locator("button:has(svg.lucide-history)").click();
  }

  row(hash: string) {
    return this.widget.drawer.getByRole("button", { name: `${hash.slice(0, 6)}...${hash.slice(-4)}` });
  }
}

// "Time left: 1 day, 3 hours" is 97200 seconds, rounded to 3600
export function readTimeLeft(text: string) {
  const [line] = /Time left: .+/.exec(text) ?? [];
  if (!line) return null;
  const parts = [...line.matchAll(/(\d+) (day|hour|minute|second)/g)].map(([, count, unit]) => ({
    count: Number(count),
    unit: unit as keyof typeof UNIT_SECONDS,
  }));
  const seconds = parts.reduce((total, { count, unit }) => total + count * UNIT_SECONDS[unit], 0);
  return { roundedTo: UNIT_SECONDS[parts.at(-1)?.unit === "day" ? "hour" : (parts.at(-1)?.unit ?? "second")], seconds };
}
