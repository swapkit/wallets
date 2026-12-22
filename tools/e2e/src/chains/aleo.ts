import { getAleoToolbox, waitForAleoTransaction } from "@swapkit/toolboxes/aleo";
import { reportTransaction } from "../links";
import { loadSeedPhrase } from "../seed";
import { assertMaySpend } from "../spending";
import type { Widget } from "../ui/widget";

const ALEO_RPC = process.env.E2E_ALEO_RPC ?? "https://api.explorer.provable.com/v1";

export async function aleoAddressFromSeed() {
  return getAleoToolbox({ phrase: await loadSeedPhrase() }).getAddress();
}

// Read from the network, because the widget shows 0 both for an empty wallet and for a failed balance request
async function mappingBalance(program: string, mapping: string, address: string) {
  const response = await fetch(`${ALEO_RPC}/mainnet/program/${program}/mapping/${mapping}/${address}`);
  if (!response.ok) throw new Error(`Aleo RPC answered ${response.status} for the balance`);
  const value: string | null = await response.json();
  if (value === null) return 0n;
  const [, amount] = /^(\d+)u(?:64|128)$/.exec(value) ?? [];
  if (!amount) throw new Error(`Unexpected Aleo balance: ${value}`);
  return BigInt(amount);
}

export const publicBalance = (address: string) => mappingBalance("credits.aleo", "account", address);
export const usdcxBalance = (address: string) => mappingBalance("usdcx_stablecoin.aleo", "balances", address);

export function formatAleo(microcredits: bigint) {
  const digits = microcredits.toString().padStart(7, "0");
  return `${digits.slice(0, -6)}.${digits.slice(-6)}`.replace(/\.?0+$/, "");
}

// Every transaction the widget broadcasts, as the node answers with its id
export function reportBroadcasts({ page }: Widget) {
  page.on("response", async (response) => {
    if (!(response.url().includes("/transaction/broadcast") && response.ok())) return;
    reportTransaction(aleoTransactionUrl(JSON.parse(await response.text())));
  });
}

const aleoTransactionUrl = (id: string) => `https://aleoscan.io/transaction?id=${id}`;

// Swaps may deliver ALEO as a private record. This makes one on purpose, so the unshield does not depend on the provider.
export async function shield(microcredits: bigint) {
  assertMaySpend();
  const toolbox = getAleoToolbox({ phrase: await loadSeedPhrase() });
  const sender = await toolbox.getAddress();
  const transaction = await toolbox.signTransaction({
    functionName: "transfer_public_to_private",
    inputs: [sender, `${microcredits}u64`],
    priorityFee: 0,
    programName: "credits.aleo",
    sender,
  });
  const id = await toolbox.broadcastTransaction(transaction);
  reportTransaction(aleoTransactionUrl(id));
  await waitForAleoTransaction(id, { timeoutMs: 180_000 });
  return id;
}
