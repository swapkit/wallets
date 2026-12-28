import { Chain } from "@swapkit/helpers";

// What each test needs in the test wallet before it starts. `funds:check` reads it too
export const TEST_FUNDS = {
  "history/own-swap": { "AVAX.AVAX": "0.32" },
  "near-name": { "NEAR.NEAR": "0.15" },
  "send/aleo": { "ALEO.ALEO": "1" },
  "send/aleo, USDCx": { "ALEO.ALEO": "0.1", "ALEO.USDCX-usdcx_stablecoin.aleo": "0.1" },
  "send/dogecoin": { "DOGE.DOGE": "3" },
  "swap/aleo": { "ALEO.ALEO": "70.005" },
  "swap/avalanche": { "AVAX.AVAX": "0.25" },
  "swap/ethereum": { "ETH.ETH": "0.004" },
  "unshield/aleo": { "ALEO.ALEO": "1" },
};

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
