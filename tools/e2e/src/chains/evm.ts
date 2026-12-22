import { type Chain, getRPCUrl } from "@swapkit/helpers";
import { Contract, formatEther, HDNodeWallet, JsonRpcProvider } from "ethers";
import { loadSeedPhrase } from "../seed";

const RPC_URLS: Record<string, string> = {
  AVAX: process.env.E2E_AVAX_RPC ?? "https://avalanche-c-chain-rpc.publicnode.com",
  ETH: process.env.E2E_ETH_RPC ?? "https://ethereum-rpc.publicnode.com",
};

export async function evmAddressFromSeed() {
  return HDNodeWallet.fromPhrase(await loadSeedPhrase()).address;
}

export function evmProvider(chain: string) {
  const url = RPC_URLS[chain];
  if (!url) throw new Error(`No RPC configured for ${chain}`);
  return new JsonRpcProvider(url);
}

export async function waitForSuccessfulTransaction(chain: string, hash: string) {
  const receipt = await evmProvider(chain).waitForTransaction(hash, 1, 10 * 60_000);
  if (!receipt) throw new Error(`${hash} was not mined in time`);
  return receipt;
}

export function tokenBalance(chain: string, token: string, owner: string): Promise<bigint> {
  const erc20 = new Contract(token, ["function balanceOf(address) view returns (uint256)"], evmProvider(chain));
  return erc20.getFunction("balanceOf")(owner);
}

// What a plain transfer costs right now on the chain's own network, in its native coin
export async function transferFee(chain: Chain) {
  const { gasPrice } = await new JsonRpcProvider(await getRPCUrl(chain)).getFeeData();
  return Number(formatEther((gasPrice ?? 0n) * 21_000n));
}
