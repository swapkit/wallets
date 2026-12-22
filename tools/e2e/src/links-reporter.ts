import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { SWAP_LINK, TRANSACTION_LINK } from "./links";

const LABELS: Record<string, string> = { [SWAP_LINK]: "swap", [TRANSACTION_LINK]: "tx" };
const FILE = resolve(import.meta.dirname, "../test-results/links.md");

export default class LinksReporter implements Reporter {
  private lines: string[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    const links = result.annotations.filter(({ type }) => type in LABELS);
    if (links.length === 0) return;
    this.lines.push(
      `- ${result.status}: ${test.title}`,
      ...links.map(({ description, type }) => `  - ${LABELS[type]}: ${description}`),
    );
  }

  onEnd() {
    if (this.lines.length === 0) return;
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, `${this.lines.join("\n")}\n`);
    console.info(`\nTransactions of this run (also in test-results/links.md):\n${this.lines.join("\n")}`);
  }
}
