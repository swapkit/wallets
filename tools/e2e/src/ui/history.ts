import type { Widget } from "./widget";

const UNIT_SECONDS = { day: 86_400, hour: 3_600, minute: 60, second: 1 };

export class History {
  constructor(private readonly widget: Widget) {}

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
