import { type AssetValue, Chain, type EVMChain, EVMChains } from "@swapkit/helpers";

// Other chains either have few tokens or an identifier suffix that isn't a real contract address.
export function hasContractAddresses(chain: string) {
  return chain === Chain.Solana || EVMChains.includes(chain as EVMChain);
}

export function getDisplayContractAddress(asset: AssetValue | undefined) {
  return asset?.address && hasContractAddresses(asset.chain) ? asset.address : undefined;
}
