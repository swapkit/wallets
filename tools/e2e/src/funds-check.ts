import { Chain } from "@swapkit/helpers";
import { CHAIN_CATALOG, getChainName } from "../../../packages/ui/src/react/lib/chain-catalog";
import { canSendOnChain } from "../../../packages/ui/src/react/modes/wallet/lib/send-validation";
import { WIDGET_ID, WIDGET_KEY } from "./api";
import { readBalances } from "./balances";
import { addressesFromSeed } from "./chains/addresses";
import { SEND_AMOUNTS, type SendChain, TEST_FUNDS } from "./needed-funds";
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
  const [gas] = await readBalances(chain, addressOn(chain));
  return Number(gas?.value ?? 0);
}

// Every asset the tests need is the gas asset of its chain
const needsOn = (chain: Chain): Need[] => [
  ...Object.entries(TEST_FUNDS).flatMap(([test, funds]) =>
    Object.entries(funds)
      .filter(([asset]) => asset.startsWith(`${chain}.`))
      .map(([, amount]) => ({ amount: Number(amount), test })),
  ),
  ...(chain in SEND_AMOUNTS ? [{ amount: SEND_AMOUNTS[chain as SendChain].needed, test: "wallet-mode/send" }] : []),
];

// Tests run one by one, so the balance has to cover the most demanding one
async function describe(chain: Chain) {
  const name = getChainName(chain);
  const needs = needsOn(chain);
  const needed = Math.max(...needs.map(({ amount }) => amount));
  const tests = needs.map(({ test }) => test).join(", ");
  try {
    const held = await gasBalance(chain);
    const enough = held >= needed;
    const topUp = enough ? "" : `\n   Send it to ${addressOn(chain)}`;
    return `${enough ? "✅" : "➖"} ${name}: holds ${held}, needs ${needed} for ${tests}${topUp}`;
  } catch (error) {
    return `❔ ${name}: could not be read, ${(error as Error).message}`;
  }
}

const needed = await Promise.all(CHAINS.filter((chain) => needsOn(chain).length > 0).map(describe));

const others = await Promise.all(
  CHAINS.filter((chain) => canSendOnChain(chain) && needsOn(chain).length === 0).map(async (chain) => {
    const held = addressOn(chain) ? await gasBalance(chain).catch((error: Error) => error.message) : "no address";
    if (typeof held === "string") return `❔ ${getChainName(chain)}: could not be read, ${held}`;
    return held > 0 ? "" : `➖ ${getChainName(chain)}: ${addressOn(chain)}`;
  }),
);

console.info(`Needed by the tests that spend:\n\n${needed.join("\n")}`);
console.info("\nEmpty, so `wallet-mode/chains` cannot prepare a send there. Any amount is enough:\n");
console.info(others.filter(Boolean).join("\n") || "None");
process.exit(0);
