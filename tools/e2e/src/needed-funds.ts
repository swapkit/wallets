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
  "swap/tron": { "TRON.TRX": "45" },
  "unshield/aleo": { "ALEO.ALEO": "1" },
};

// Real sends of the wallet mode: `needed` covers `sent`, its fee and what the network makes an account keep
export const SEND_AMOUNTS = {
  [Chain.BinanceSmartChain]: { needed: 0.0005, sent: "0.0001" },
  [Chain.Cosmos]: { needed: 0.05, sent: "0.01" },
  [Chain.Ethereum]: { needed: 0.0004, sent: "0.0001" },
  [Chain.Solana]: { needed: 0.005, sent: "0.001" },
  [Chain.THORChain]: { needed: 0.2, sent: "0.1" },
  // The first run also pays 1.1 TRX to create the account it sends to
  [Chain.Tron]: { needed: 1.5, sent: "0.1" },
};
export type SendChain = keyof typeof SEND_AMOUNTS;
