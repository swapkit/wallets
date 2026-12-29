import { type Chain, SwapKitApi } from "@swapkit/helpers";
import { parseUnits } from "ethers";
import "./api";
import { testWalletAddress } from "./chains/addresses";

export const readBalances = (chain: Chain, address: string) =>
  SwapKitApi.getChainBalance({ address, chain, scamFilter: false });

// In base units, of the test wallet unless another address is given
export async function assetBalance(asset: string, address?: string) {
  const chain = asset.split(".")[0] as Chain;
  const balances = await readBalances(chain, address ?? (await testWalletAddress(chain)));
  const held = balances.find(({ identifier }) => identifier.toLowerCase() === asset.toLowerCase());
  return held ? parseUnits(held.value, held.decimal) : 0n;
}

// In base units, with 0 decimals for an asset the account does not hold
export async function readHolding(asset: string, address: string) {
  const balances = await readBalances(asset.split(".")[0] as Chain, address);
  const held = balances.find(({ identifier }) => identifier.toLowerCase() === asset.toLowerCase());
  return { base: held ? parseUnits(held.value, held.decimal) : 0n, decimal: held?.decimal ?? 0 };
}
