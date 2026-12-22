import { expect } from "@playwright/test";
import { getAleoToolbox, waitForAleoTransaction } from "@swapkit/toolboxes/aleo";
import { reportTransaction } from "./links";
import { loadSeedPhrase } from "./seed";
import type { Widget } from "./widget";

export const USDCX = "ALEO.USDCX-usdcx_stablecoin.aleo";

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

// Moves the wallet's shielded deliveries to its public balance from the Aleo screen, and returns the label of the
// button it pressed, which says how much the widget expects to move
export async function unshield(widget: Widget) {
  if (await widget.drawer.isVisible()) await widget.drawer.getByRole("button", { name: "Close" }).click();
  await widget.walletButton.click();
  await widget.drawer.getByRole("button", { exact: true, name: "Aleo" }).click();
  await widget.drawer.getByRole("button", { name: /^Unshield shielded swap deliver/ }).click();

  const dialog = widget.page.getByRole("dialog", { name: "Unshield Aleo" });
  const button = dialog.getByRole("button", { name: /^(Unshield [\d.]+ ALEO|Resume unshield)$/ });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const label = await button.textContent();
  await button.click();
  const outcome = dialog.getByText("Unshield complete").or(dialog.getByText("Unshield needs attention"));
  await expect(outcome).toBeVisible({ timeout: 40 * 60_000 });
  await expect(dialog, "the widget completes the unshield").toContainText("Unshield complete");
  return label;
}
