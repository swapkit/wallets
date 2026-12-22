import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { SWAP_LINK, TRANSACTION_LINK } from "./links";

const LABELS: Record<string, string> = { [SWAP_LINK]: "swap", [TRANSACTION_LINK]: "tx" };
const FILE = resolve(import.meta.dirname, "../test-results/links.md");

export default class SummaryReporter implements Reporter {
  private lines: string[] = [];
  private skipped: string[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === "skipped") {
      const reason = result.annotations.find(({ type }) => type === "skip")?.description;
      this.skipped.push(`- ${test.title}: ${reason ?? "no reason given"}`);
    }
    const annotations = result.annotations.filter(({ type }) => type in LABELS);
    const swaps = annotations.filter(({ type }) => type === SWAP_LINK).map(({ description }) => description);
    // A swap that starts with an Aleo transaction is reported twice; the tracker already covers it
    const links = annotations.filter(({ description = "", type }) => {
      const hash = new URL(description).searchParams.get("id");
      return type === SWAP_LINK || !hash || !swaps.some((swap) => swap?.includes(hash));
    });
    if (links.length === 0) return;
    this.lines.push(
      `- ${result.status}: ${test.title}`,
      ...links.map(({ description, type }) => `  - ${LABELS[type]}: ${description}`),
    );
  }

  onEnd() {
    if (this.skipped.length > 0) console.info(`\nSkipped, so not verified:\n${this.skipped.join("\n")}`);
    if (this.lines.length === 0) return;
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, `${this.lines.join("\n")}\n`);
    console.info(`\nTransactions of this run (also in test-results/links.md):\n${this.lines.join("\n")}`);
  }
}
