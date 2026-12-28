import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Locator, test } from "@playwright/test";
import { addToBudget, parseSpendLimit } from "./budget";

export const FUNDS_TAG = "@funds";

// Called before anything is broadcast: a test that forgot its tag would otherwise spend in a normal run
export function assertMaySpend() {
  if (!(process.env.E2E_SPEND && test.info().tags.includes(FUNDS_TAG)))
    throw new Error(`Only tests tagged ${FUNDS_TAG} and run with \`bun run test:all\` may spend real funds`);
}

// Playwright restarts its worker after a failure, so the total of the run lives in a file
export function assertWithinBudget(usd: number) {
  const ledger = join(tmpdir(), `swapkit-e2e-spend-${process.env.E2E_RUN_ID}`);
  const spent = existsSync(ledger) ? Number(readFileSync(ledger, "utf8")) : 0;
  const total = addToBudget({ limit: parseSpendLimit(process.env.E2E_MAX_SPEND_USD), spent, usd });
  writeFileSync(ledger, String(total));
}

// The first dollar amount of the Confirm swap dialog is what the wallet pays
export async function readPayUsd(dialog: Locator) {
  const [, usd = ""] = /\$([\d.,]+)/.exec((await dialog.textContent()) ?? "") ?? [];
  return Number(usd.replaceAll(",", ""));
}
