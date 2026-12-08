import { type Chain, type EVMChain, EVMChains } from "@swapkit/helpers";

export function isEvmChain(chain: Chain): chain is EVMChain {
  return (EVMChains as readonly Chain[]).includes(chain);
}
