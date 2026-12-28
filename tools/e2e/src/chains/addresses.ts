import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import type { Chain } from "@swapkit/helpers";
import { loadSeedPhrase } from "../seed";

const SCRIPT = resolve(import.meta.dirname, "derive-addresses.ts");

function derive(args: string[], phrase: string) {
  const { status, stdout } = spawnSync("bun", ["run", SCRIPT, ...args], { encoding: "utf8", input: phrase });
  if (status !== 0) throw new Error("Could not derive the addresses of the test wallet");
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "{}") as Partial<Record<Chain, string[]>>;
}

// Every first-account address the seed has on each chain. Some SDK dependencies only load in Bun, and Playwright runs in Node
export function addressesFromSeed(chains: Chain[], phrase: string) {
  return derive(chains, phrase);
}

const testWallet = new Map<Chain, string>();

// The first address of the test wallet on a chain
export async function testWalletAddress(chain: Chain) {
  const known = testWallet.get(chain) ?? derive([chain], await loadSeedPhrase())[chain]?.[0];
  if (!known) throw new Error(`The test wallet has no address on ${chain}`);
  testWallet.set(chain, known);
  return known;
}

// The address at one derivation path, e.g. "m/44'/60'/0'/0/1"
export function addressAtPath(chain: Chain, path: string, phrase: string) {
  return derive([`${chain}=${path}`], phrase)[chain]?.[0];
}

// Some accounts depend on the wallet and not only on the seed. Their address is noted once and must not change
export const notedAddress = (walletName: string, chain: Chain) =>
  process.env[`E2E_ADDRESS_${walletName}_${chain}`.toUpperCase()];
