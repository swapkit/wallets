import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { getAleoToolbox } from "@swapkit/toolboxes/aleo";
import { loadSeedPhrase } from "./seed";
import type { Widget } from "./widget";

const ALEO_RPC = process.env.E2E_ALEO_RPC ?? "https://api.explorer.provable.com/v1";

export async function aleoAddressFromSeed() {
  return getAleoToolbox({ phrase: await loadSeedPhrase() }).getAddress();
}

// Read from the network, because the widget shows 0 both for an empty wallet and for a failed balance request
export async function publicBalance(address: string) {
  const url = `${ALEO_RPC}/mainnet/program/credits.aleo/mapping/account/${address}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Aleo RPC answered ${response.status} for the balance`);
  const value: string | null = await response.json();
  if (value === null) return 0n;
  const [, microcredits] = /^(\d+)u64$/.exec(value) ?? [];
  if (!microcredits) throw new Error(`Unexpected Aleo balance: ${value}`);
  return BigInt(microcredits);
}

export function formatAleo(microcredits: bigint) {
  const digits = microcredits.toString().padStart(7, "0");
  return `${digits.slice(0, -6)}.${digits.slice(-6)}`.replace(/\.?0+$/, "");
}

const SESSION_KEYS = /^(swapkit-transaction-history$|sk-aleo-)/;
const SESSION_FILE = join(homedir(), ".swapkit-e2e", "aleo-session.json");

// The widget's own record of swaps and shielded deliveries. Without it a second run could not find ALEO that is
// already paid for, and would buy it again.
export const session = {
  clear: () => rmSync(SESSION_FILE, { force: true }),
  clearPurchase: () => rmSync(`${SESSION_FILE}.buying`, { force: true }),
  hasUnrecordedPurchase: () => existsSync(`${SESSION_FILE}.buying`),
  markPurchase() {
    mkdirSync(dirname(SESSION_FILE), { recursive: true });
    writeFileSync(`${SESSION_FILE}.buying`, new Date().toISOString());
  },
  purchaseFile: `${SESSION_FILE}.buying`,
  async restore({ page }: Widget) {
    if (!existsSync(SESSION_FILE)) return;
    await page.addInitScript(
      (entries) => {
        for (const [key, value] of entries) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
      },
      Object.entries(JSON.parse(readFileSync(SESSION_FILE, "utf8")) as Record<string, string>),
    );
  },
  async save({ page }: Widget) {
    const entries = await page.evaluate(() => Object.entries(localStorage));
    mkdirSync(dirname(SESSION_FILE), { recursive: true });
    writeFileSync(SESSION_FILE, JSON.stringify(Object.fromEntries(entries.filter(([key]) => SESSION_KEYS.test(key)))));
  },
};
