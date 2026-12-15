import { type AssetValue, Chain, type EVMChain, EVMChains } from "@swapkit/helpers";

// Other chains either have few tokens or an identifier suffix that isn't a real contract address.
export function getDisplayContractAddress(asset: AssetValue | undefined) {
  if (!asset?.address) return undefined;
  if (asset.chain === Chain.Solana || EVMChains.includes(asset.chain as EVMChain)) return asset.address;
  return undefined;
}
