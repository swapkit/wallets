import { Chain } from "@swapkit/helpers";
import { formatUnits } from "ethers";
import { CHAIN_CATALOG, getChainName } from "../../../packages/ui/src/react/lib/chain-catalog";
import { canSendOnChain } from "../../../packages/ui/src/react/modes/wallet/lib/send-validation";
import { WIDGET_ID, WIDGET_KEY, widgetAuthHeaders } from "./api";
import { addressesFromSeed } from "./chains/addresses";
import { API_URL } from "./env";
import { ASSETS, type Asset } from "./funding";
import { neededToLend, SEND_AMOUNTS, type SendChain, TEST_FUNDS } from "./needed-funds";
import { loadSeedPhrase } from "./seed";

type Need = { amount: number; test: string };

if (!(WIDGET_ID && WIDGET_KEY)) throw new Error("Set SWAPKIT_WIDGET_ID and SWAPKIT_WIDGET_KEY to read the balances");

const CHAINS = CHAIN_CATALOG.map(({ chain }) => chain);
const addresses = addressesFromSeed(CHAINS, await loadSeedPhrase());

// The keystore uses its native SegWit account on Bitcoin
const addressOn = (chain: Chain) =>
  (chain === Chain.Bitcoin ? addresses[chain]?.find((address) => address.startsWith("bc1q")) : addresses[chain]?.[0]) ??
  "";

async function gasBalance(chain: Chain) {
  const response = await fetch(`${API_URL}/balance?${new URLSearchParams({ address: addressOn(chain), chain })}`, {
    headers: await widgetAuthHeaders(),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`the API answered ${response.status}`);
  const [gas] = (await response.json()) as { value: string }[];
  return Number(gas?.value ?? 0);
}

async function assetBalance(asset: Asset) {
  const { balance, decimals } = ASSETS[asset];
  return Number(formatUnits(await balance(), decimals));
}

const testNeeds = (asset: Asset): Need[] =>
  Object.entries(TEST_FUNDS).flatMap(([test, funds]) => {
    const amount = (funds as Partial<Record<Asset, string>>)[asset];
    return amount ? [{ amount: Number(amount), test }] : [];
  });

const sendNeeds = (chain: Chain): Need[] =>
  chain in SEND_AMOUNTS ? [{ amount: neededToLend(chain as SendChain), test: "wallet-mode/send" }] : [];

// Tests run one by one, so the balance has to cover the most demanding one
async function describe(name: string, chain: Chain, needs: Need[], read: () => Promise<number>, buyable: boolean) {
  const needed = Math.max(...needs.map(({ amount }) => amount));
  const tests = needs.map(({ test }) => test).join(", ");
  try {
    const held = await read();
    const enough = held >= needed;
    const topUp = enough
      ? ""
      : `\n   ${buyable ? "The tests buy it with AVAX, or send it" : "Send it"} to ${addressOn(chain)}`;
    return { enough, line: `${enough ? "✅" : "➖"} ${name}: holds ${held}, needs ${needed} for ${tests}${topUp}` };
  } catch (error) {
    return { enough: false, line: `❔ ${name}: could not be read, ${(error as Error).message}` };
  }
}

const assets = Object.keys(ASSETS) as Asset[];
const assetChain = (asset: Asset) => asset.split(".")[0] as Chain;
const isGas = (asset: Asset) => !asset.includes("-");
const covered = new Set(assets.filter(isGas).map(assetChain));

const needed = await Promise.all([
  ...assets.map((asset) => {
    const chain = assetChain(asset);
    const needs = [...testNeeds(asset), ...(isGas(asset) ? sendNeeds(chain) : [])];
    return describe(asset.split("-")[0] ?? asset, chain, needs, () => assetBalance(asset), !!ASSETS[asset].buyOn);
  }),
  ...CHAINS.filter((chain) => chain in SEND_AMOUNTS && !covered.has(chain)).map((chain) =>
    describe(getChainName(chain), chain, sendNeeds(chain), () => gasBalance(chain), false),
  ),
]);

const others = await Promise.all(
  CHAINS.filter((chain) => canSendOnChain(chain) && !covered.has(chain) && !(chain in SEND_AMOUNTS)).map(
    async (chain) => {
      const held = addressOn(chain) ? await gasBalance(chain).catch((error: Error) => error.message) : "no address";
      if (typeof held === "string") return `❔ ${getChainName(chain)}: could not be read, ${held}`;
      return held > 0 ? "" : `➖ ${getChainName(chain)}: ${addressOn(chain)}`;
    },
  ),
);

console.info(`Needed by the tests that spend:\n\n${needed.map(({ line }) => line).join("\n")}`);
console.info("\nEmpty, so `wallet-mode/funded` leaves them out. Any amount is enough:\n");
console.info(others.filter(Boolean).join("\n") || "None");
process.exit(0);
