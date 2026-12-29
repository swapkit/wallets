import { formatUnits } from "ethers";
import { reportTransaction } from "../links";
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
