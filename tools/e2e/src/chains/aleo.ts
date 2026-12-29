import { getAleoToolbox, waitForAleoTransaction } from "@swapkit/toolboxes/aleo";
import { formatUnits } from "ethers";
import { reportTransaction } from "../links";
import { loadSeedPhrase } from "../seed";
import { assertMaySpend } from "../spending";
import type { Widget } from "../ui/widget";

export const formatAleo = (microcredits: bigint) => formatUnits(microcredits, 6).replace(/\.0$/, "");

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
