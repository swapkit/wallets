import { expect } from "@playwright/test";
import { Chain } from "@swapkit/helpers";
import { getUtxoToolbox } from "@swapkit/toolboxes/utxo";
import { loadSeedPhrase } from "../seed";
import type { Widget } from "../ui/widget";

const DOGE_API = process.env.E2E_DOGE_API ?? "https://api.blockchair.com/dogecoin";

type Unspent = { transaction_hash: string; value: number };
type Dashboard = {
  inputs: { recipient: string; value: number }[];
  outputs: { recipient: string; value: number }[];
  transaction: { fee: number; size: number };
};

async function read<T>(path: string) {
  const response = await fetch(`${DOGE_API}${path}`);
  if (!response.ok) throw new Error(`${DOGE_API} answered ${response.status}`);
  const { data }: { data: T | null } = await response.json();
  return data;
}

export async function dogeAddressFromSeed() {
  const toolbox = await getUtxoToolbox(Chain.Dogecoin, { phrase: await loadSeedPhrase() });
  return (await toolbox.getAddress()) ?? "";
}

export async function dogeBalance(address: string) {
  const unspent = await read<Unspent[]>(`/outputs?q=recipient(${address}),is_spent(false)&limit=100`);
  return BigInt((unspent ?? []).reduce((total, { value }) => total + value, 0));
}

// Read from the network once it knows the transaction, never from the widget
export async function dogeTransaction(hash: string) {
  let found: Dashboard | undefined;
  await expect
    .poll(
      async () => {
        found = (await read<Record<string, Dashboard>>(`/dashboards/transaction/${hash}`).catch(() => null))?.[hash];
        return !!found?.outputs.length;
      },
      { intervals: [10_000], timeout: 5 * 60_000 },
    )
    .toBe(true);
  if (!found) throw new Error(`The network does not know ${hash}`);
  return found;
}

// Replaces the live estimate the widget reads, in sat/byte
export async function suggestFeeRate({ page }: Widget, rate: number) {
  await page.route(/bitgo\.com\/api\/v2\/doge\/tx\/fee/, (route) =>
    route.fulfill({ json: { feePerKb: rate * 1_000 } }),
  );
}

// One coin of a fixed value, so a send can be estimated without holding funds
export async function fakeCoin({ page }: Widget, value: number) {
  const coin = { index: 0, is_spent: false, script_hex: "", transaction_hash: "0".repeat(64), value };
  await page.route(/\/dogecoin\/outputs\?/, (route) =>
    route.fulfill({ json: { context: { code: 200 }, data: [coin] } }),
  );
}
