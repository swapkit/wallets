import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Locator, test } from "@playwright/test";
import { addSendFee, addToBudget, parseSpendLimit } from "./budget";

const FUNDS_TAG = "@funds";

// Called before anything is broadcast: a test that forgot its tag would otherwise spend in a normal run
export function assertMaySpend() {
  if (!(process.env.E2E_SPEND && test.info().tags.includes(FUNDS_TAG)))
    throw new Error(`Only tests tagged ${FUNDS_TAG} and run with \`bun run test:all\` may spend real funds`);
}

// Playwright restarts its worker after a failure, so the total of the run lives in a file
function updateLedger(name: string, add: (spent: number) => number) {
  const ledger = join(tmpdir(), `swapkit-e2e-${name}-${process.env.E2E_RUN_ID}`);
  const spent = existsSync(ledger) ? Number(readFileSync(ledger, "utf8")) : 0;
  writeFileSync(ledger, String(add(spent)));
}

export function assertWithinBudget(usd: number) {
  const limit = parseSpendLimit(process.env.E2E_MAX_SPEND_USD);
  updateLedger("spend", (spent) => addToBudget({ limit, spent, usd }));
}

export function assertWithinSendLimits(send: { amountUsd: number; feeUsd: number; maxFeeUsd?: number }) {
  const limit = parseSpendLimit(process.env.E2E_MAX_FEES_USD ?? "10", "E2E_MAX_FEES_USD");
  updateLedger("fees", (spent) => addSendFee({ ...send, limit, spent }));
}

// The first dollar amount of the Confirm swap dialog is what the wallet pays
export async function readPayUsd(dialog: Locator) {
  const [, usd = ""] = /\$([\d.,]+)/.exec((await dialog.textContent()) ?? "") ?? [];
  return Number(usd.replaceAll(",", ""));
}
