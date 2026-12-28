import type { Chain, EVMChain } from "@swapkit/helpers";
import { getProvider } from "@swapkit/toolboxes/evm";
import { formatEther } from "ethers";

export async function waitForSuccessfulTransaction(chain: EVMChain, hash: string) {
  const receipt = await (await getProvider(chain)).waitForTransaction(hash, 1, 10 * 60_000);
  if (!receipt) throw new Error(`${hash} was not mined in time`);
  return receipt;
}

// What a plain transfer costs right now on the chain's own network, in its native coin
export async function transferFee(chain: Chain) {
  const { gasPrice } = await (await getProvider(chain as EVMChain)).getFeeData();
  return Number(formatEther((gasPrice ?? 0n) * 21_000n));
}
