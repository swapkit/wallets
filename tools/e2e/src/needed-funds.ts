import { Chain } from "@swapkit/helpers";

// What each test needs in the test wallet before it starts. `funds:check` reads it too
export const TEST_FUNDS = { "history/own-swap": { "AVAX.AVAX": "0.32" }, "near-name": { "NEAR.NEAR": "0.15" } };

// Real sends of the wallet mode: `needed` covers `sent`, its fee and what the network makes an account keep
export const SEND_AMOUNTS = {
  [Chain.Aleo]: { needed: 1.2, sent: "0.1" },
  [Chain.Aptos]: { needed: 0.02, sent: "0.01" },
  [Chain.Avalanche]: { needed: 0.06, sent: "0.05" },
  [Chain.Base]: { needed: 0.0003, sent: "0.0002" },
  [Chain.BinanceSmartChain]: { needed: 0.0005, sent: "0.0001" },
  [Chain.Bitcoin]: { needed: 0.000015, sent: "0.00001" },
  [Chain.BitcoinCash]: { needed: 0.0012, sent: "0.001" },
  [Chain.Cardano]: { needed: 2.6, sent: "1.2" },
  [Chain.Cosmos]: { needed: 0.05, sent: "0.01" },
  [Chain.Dash]: { needed: 0.012, sent: "0.01" },
  [Chain.Dogecoin]: { needed: 3.5, sent: "2" },
  [Chain.Ethereum]: { needed: 0.0004, sent: "0.0002" },
  [Chain.Hype]: { needed: 0.006, sent: "0.005" },
  [Chain.Litecoin]: { needed: 0.011, sent: "0.01" },
  [Chain.Maya]: { needed: 1, sent: "0.5" },
  [Chain.Near]: { needed: 0.03, sent: "0.01" },
  [Chain.Quantus]: { needed: 0.02, sent: "0.01" },
  // The first send to an account has to leave the network's reserve in it: 1 XRP, 1 XLM
  [Chain.Ripple]: { needed: 2.2, sent: "1.1" },
  [Chain.Solana]: { needed: 0.005, sent: "0.002" },
  [Chain.Starknet]: { needed: 3, sent: "1.37" },
  [Chain.Stellar]: { needed: 1.6, sent: "1.5" },
  [Chain.Sui]: { needed: 0.2, sent: "0.1" },
  [Chain.THORChain]: { needed: 0.2, sent: "0.1" },
  [Chain.Ton]: { needed: 0.6, sent: "0.5" },
  // The first run also pays 1.1 TRX to create the account it sends to
  [Chain.Tron]: { needed: 1.5, sent: "0.1" },
  [Chain.Zcash]: { needed: 0.0012, sent: "0.001" },
};
export type SendChain = keyof typeof SEND_AMOUNTS;

export type TokenSend = { asset: string; chain: SendChain; maxFeeUsd?: number; sent: string };

export const TOKEN_SENDS: TokenSend[] = [
  { asset: "BASE.USDC-0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: Chain.Base, sent: "0.1" },
  { asset: "SOL.USDC-EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", chain: Chain.Solana, sent: "0.1" },
  // An account that never held USDT doubles the energy, about 13 TRX
  { asset: "TRON.USDT-TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", chain: Chain.Tron, maxFeeUsd: 5, sent: "0.1" },
  // The first send to an account also pays Hyperliquid 1 USDC to open it
  { asset: "HYPE.USDC-USDC:0x6d1e7cde53ba9467b783cb7c530ce054", chain: Chain.Hype, sent: "0.5" },
];
