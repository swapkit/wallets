import type { Widget } from "../ui/widget";

const BROADCAST = "**/wallet/broadcasttransaction";

type BroadcastAnswer = { code?: string; result?: boolean; txid?: string };
type SignedTransaction = {
  raw_data: { contract: { parameter: { value: { amount?: number; owner_address?: string } } }[] };
  txID: string;
};
type Broadcast = { network: BroadcastAnswer; transaction: SignedTransaction; widget: BroadcastAnswer };

async function nodeRequest<T>(url: string, body: unknown) {
  const response = await fetch(url, {
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
    method: "POST",
    signal: AbortSignal.timeout(30_000),
  });
  return (await response.json()) as T;
}

// Does what some wallets do on their own: the signed transaction reaches the network just before the widget sends it.
// Both answers are the node's
export async function sendBeforeTheWidget({ page }: Widget) {
  const broadcasts: Broadcast[] = [];
  await page.route(BROADCAST, async (route) => {
    const body = route.request().postData() ?? "";
    const network = await nodeRequest<BroadcastAnswer>(route.request().url(), body);
    const response = await route.fetch();
    broadcasts.push({ network, transaction: JSON.parse(body), widget: await response.json() });
    await route.fulfill({ response });
  });
  return broadcasts;
}

// The signed transaction never leaves the browser, so nothing is spent
export async function loseTheBroadcast({ page }: Widget) {
  const lost: string[] = [];
  await page.route(BROADCAST, (route) => {
    if (route.request().method() === "POST") lost.push(route.request().postDataJSON().txID);
    return route.abort();
  });
  return lost;
}

export function readTransaction(hash: string) {
  return nodeRequest<{ blockNumber?: number; id?: string; result?: string }>(
    "https://api.trongrid.io/wallet/gettransactioninfobyid",
    { value: hash },
  );
}
