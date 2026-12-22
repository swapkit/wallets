import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { SWAP_LINK, TRANSACTION_LINK } from "./links";
import { MATRIX_ANNOTATION, matrixTable } from "./matrix";

const LABELS: Record<string, string> = { [SWAP_LINK]: "swap", [TRANSACTION_LINK]: "tx" };
const RESULTS = resolve(import.meta.dirname, "../test-results");
const FILE = resolve(RESULTS, "links.md");
const MATRIX_FILE = resolve(RESULTS, "wallet-mode.md");

export default class SummaryReporter implements Reporter {
  private lines: string[] = [];
  private tables: string[] = [];
  private skipped: string[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === "skipped") {
      const reason = result.annotations.find(({ type }) => type === "skip")?.description;
      this.skipped.push(`- ${test.title}: ${reason ?? "no reason given"}`);
    }
    for (const { description = "", type } of result.annotations)
      if (type === MATRIX_ANNOTATION) this.tables.push(matrixTable(description));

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
    mkdirSync(RESULTS, { recursive: true });
    if (this.tables.length > 0) {
      writeFileSync(MATRIX_FILE, this.tables.join("\n"));
      console.info(`\nWallet mode (also in test-results/wallet-mode.md):\n\n${this.tables.join("\n")}`);
    }
    if (this.lines.length === 0) return;
    writeFileSync(FILE, `${this.lines.join("\n")}\n`);
    console.info(`\nTransactions of this run (also in test-results/links.md):\n${this.lines.join("\n")}`);
  }
}
