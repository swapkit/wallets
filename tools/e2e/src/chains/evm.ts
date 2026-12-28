import { type Chain, type EVMChain, FeeOption } from "@swapkit/helpers";
import { getEvmToolbox, getProvider } from "@swapkit/toolboxes/evm";

export async function waitForSuccessfulTransaction(chain: EVMChain, hash: string) {
  const receipt = await (await getProvider(chain)).waitForTransaction(hash, 1, 10 * 60_000);
  if (!receipt) throw new Error(`${hash} was not mined in time`);
  return receipt;
}

// What the SDK expects a plain transfer to cost on the chain's own network
export async function transferFee(chain: Chain, address: string) {
  const provider = await getProvider(chain as EVMChain);
  const toolbox = await getEvmToolbox(chain as EVMChain, { provider });
  const transfer = { data: "0x", from: address, to: address, value: 0n };
  const fee = await toolbox.estimateTransactionFee({ ...transfer, feeOption: FeeOption.Average });
  return fee.getValue("number");
}
