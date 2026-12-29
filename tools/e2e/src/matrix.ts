import { test } from "@playwright/test";

// The HTML report hides annotations that start with _, and shows the attached table instead
export const MATRIX_ANNOTATION = "_wallet-mode-matrix";

export type MatrixRow = { chain: string; detail?: string; feature: string; status: "fail" | "pass" | "untested" };

// Runs every check even when an earlier one fails, so one run says what works on each chain
export class Matrix {
  readonly rows: MatrixRow[] = [];

  constructor(
    private readonly wallet: string,
    private readonly scope = "",
  ) {}

  // `run` may return a note for the report
  check(chain: string, feature: string, run: () => Promise<unknown>) {
    return test.step(`${chain}: ${feature}`, async () => {
      try {
        const note = await run();
        this.rows.push({ chain, detail: typeof note === "string" && note ? note : undefined, feature, status: "pass" });
        return true;
      } catch (error) {
        this.rows.push({ chain, detail: firstLines(error as Error), feature, status: "fail" });
        return false;
      }
    });
  }

  // Same as `check`, for a step whose result the next ones need
  async value<T>(chain: string, feature: string, run: () => Promise<T>) {
    let result: T | undefined;
    await this.check(chain, feature, async () => {
      result = await run();
      const link = (result as { link?: unknown } | undefined)?.link;
      return typeof link === "string" ? link : "";
    });
    return result;
  }

  untested(chain: string, feature: string, detail: string) {
    this.rows.push({ chain, detail, feature, status: "untested" });
  }

  passed(chain: string, feature: string) {
    return this.rows.some((row) => row.chain === chain && row.feature === feature && row.status === "pass");
  }

  get failures() {
    return this.rows
      .filter(({ status }) => status === "fail")
      .map((row) => `${row.chain} ${row.feature}: ${row.detail}`);
  }

  async report() {
    const description = JSON.stringify({
      rows: this.rows,
      wallet: [this.wallet, this.scope].filter(Boolean).join(", "),
    });
    test.info().annotations.push({ description, type: MATRIX_ANNOTATION });
    await test.info().attach("Results by chain", { body: matrixPage(description), contentType: "text/html" });
  }
}

const MARKS = { fail: "❌", pass: "✅", untested: "➖" };

function readMatrix(annotation: string) {
  const { rows, wallet } = JSON.parse(annotation) as { rows: MatrixRow[]; wallet: string };
  const features = [...new Set(rows.map(({ feature }) => feature))];
  const chains = [...new Set(rows.map(({ chain }) => chain))];
  const find = (chain: string, feature: string) =>
    rows.find((candidate) => candidate.chain === chain && candidate.feature === feature);
  return { chains, features, find, rows, wallet };
}

const escapeHtml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export function matrixPage(annotation: string) {
  const { chains, features, find, rows, wallet } = readMatrix(annotation);
  const cell = (chain: string, feature: string) => {
    const row = find(chain, feature);
    return row ? `<td title="${escapeHtml(row.detail ?? "")}">${MARKS[row.status]}</td>` : "<td></td>";
  };
  const line = ({ chain, detail = "", feature, status }: MatrixRow) => {
    const text = escapeHtml(detail);
    const shown = detail.startsWith("https://") ? `<a href="${text}">${text}</a>` : text;
    return `<li>${MARKS[status]} ${escapeHtml(`${chain}, ${feature}`)}: ${shown}</li>`;
  };
  const list = (title: string, wanted: MatrixRow["status"]) => {
    const found = rows.filter(({ detail, status }) => detail && status === wanted);
    return found.length > 0 ? `<h2>${title}</h2><ul>${found.map(line).join("")}</ul>` : "";
  };
  return `<!doctype html><meta charset="utf-8"><title>${escapeHtml(wallet)}</title>
<style>
:root { color-scheme: light dark; font: 14px system-ui; } body { margin: 24px; }
table { border-collapse: collapse; } th, td { border: 1px solid #8886; padding: 4px 10px; text-align: center; }
th:first-child { text-align: left; } ul { list-style: none; padding: 0; } li { margin: 4px 0; overflow-wrap: anywhere; }
</style>
<h1>${escapeHtml(wallet)}</h1>
<table><tr><th></th>${features.map((feature) => `<th>${escapeHtml(feature)}</th>`).join("")}</tr>
${chains.map((chain) => `<tr><th>${escapeHtml(chain)}</th>${features.map((feature) => cell(chain, feature)).join("")}</tr>`).join("\n")}
</table>
${list("Failed", "fail")}${list("Not tested", "untested")}${list("Passed", "pass")}`;
}

export function matrixTable(annotation: string) {
  const { chains, features, find, rows, wallet } = readMatrix(annotation);
  const cell = (chain: string, feature: string) => {
    const row = find(chain, feature);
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
