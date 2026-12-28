import { test } from "@playwright/test";
import { findKnownIssue } from "./known-issues";

export const MATRIX_ANNOTATION = "wallet-mode-matrix";

export type MatrixRow = {
  chain: string;
  detail?: string;
  feature: string;
  status: "fail" | "known" | "pass" | "untested";
};

// Runs every check even when an earlier one fails, so one run says what works on each chain
export class Matrix {
  readonly rows: MatrixRow[] = [];

  constructor(
    private readonly wallet: string,
    private readonly scope = "",
  ) {}

  // `run` may return a note for the report
  check(chain: string, feature: string, run: () => Promise<unknown>) {
    const known = findKnownIssue(this.wallet, chain, feature);
    return test.step(`${chain}: ${feature}`, async () => {
      try {
        const note = await run();
        if (known) {
          const detail = `Works now, so remove it from KNOWN_ISSUES: ${known}`;
          this.rows.push({ chain, detail, feature, status: "fail" });
          return true;
        }
        this.rows.push({ chain, detail: typeof note === "string" && note ? note : undefined, feature, status: "pass" });
        return true;
      } catch (error) {
        const detail = firstLines(error as Error);
        this.rows.push(
          known
            ? { chain, detail: `${known}. ${detail}`, feature, status: "known" }
            : { chain, detail, feature, status: "fail" },
        );
        return false;
      }
    });
  }

  untested(chain: string, feature: string, detail: string) {
    this.rows.push({ chain, detail, feature, status: "untested" });
  }

  passed(chain: string, feature: string) {
    return this.rows.some((row) => row.chain === chain && row.feature === feature && row.status === "pass");
  }

  // False when every check was left out
  get hasResults() {
    return this.rows.some(({ status }) => status !== "untested");
  }

  get failures() {
    return this.rows
      .filter(({ status }) => status === "fail")
      .map((row) => `${row.chain} ${row.feature}: ${row.detail}`);
  }

  report() {
    const description = JSON.stringify({
      rows: this.rows,
      wallet: [this.wallet, this.scope].filter(Boolean).join(", "),
    });
    test.info().annotations.push({ description, type: MATRIX_ANNOTATION });
  }
}

const MARKS = { fail: "❌", known: "⚠️", pass: "✅", untested: "➖" };

export function matrixTable(annotation: string) {
  const { rows, wallet } = JSON.parse(annotation) as { rows: MatrixRow[]; wallet: string };
  const features = [...new Set(rows.map(({ feature }) => feature))];
  const chains = [...new Set(rows.map(({ chain }) => chain))];
  const cell = (chain: string, feature: string) => {
    const row = rows.find((candidate) => candidate.chain === chain && candidate.feature === feature);
    return row ? MARKS[row.status] : "";
  };
  return [
    `## ${wallet}`,
    "",
    `| | ${features.join(" | ")} |`,
    `| --- |${" --- |".repeat(features.length)}`,
    ...chains.map((chain) => `| ${chain} | ${features.map((feature) => cell(chain, feature)).join(" | ")} |`),
    "",
    ...rows.flatMap(({ chain, detail, feature, status }) =>
      detail ? [`- ${MARKS[status]} ${chain}, ${feature}: ${detail}`] : [],
    ),
    "",
  ].join("\n");
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

function firstLines(error: Error) {
  const lines = error.message.replace(ANSI, "").split("\n");
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8)
    .join(" | ")
    .slice(0, 600);
}
