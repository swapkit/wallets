import { Chain } from "@swapkit/helpers";

// What each test needs in the test wallet before it starts. `funds:check` reads it too
export const TEST_FUNDS = { "history/own-swap": { "AVAX.AVAX": "0.32" }, "swap/aleo": { "ALEO.ALEO": "70.005" } };

// Real sends of the wallet mode: `lent` covers `returned`, its fee and what the network makes an account keep
export const SEND_AMOUNTS = {
  [Chain.BinanceSmartChain]: { lent: "0.0005", returned: "0.0004" },
  [Chain.Cosmos]: { lent: "0.05", returned: "0.03" },
  [Chain.Ethereum]: { lent: "0.0004", returned: "0.0002" },
  [Chain.Solana]: { lent: "0.005", returned: "0.003" },
  [Chain.THORChain]: { lent: "0.2", returned: "0.1" },
  [Chain.Tron]: { lent: "1.5", returned: "1" },
};
export type SendChain = keyof typeof SEND_AMOUNTS;

// Leaves room for the fee, which on Tron includes creating the account
export const neededToLend = (chain: SendChain) => Number(SEND_AMOUNTS[chain].lent) * 2;
