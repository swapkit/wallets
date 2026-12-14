import { Chain, EVMChains, FeeOption, UTXOChains } from "@swapkit/helpers";

export const SEND_FEE_OPTIONS = [FeeOption.Average, FeeOption.Fast, FeeOption.Fastest] as const;

export const FEE_LABELS: Record<FeeOption, string> = {
  [FeeOption.Average]: "Normal",
  [FeeOption.Fast]: "Fast",
  [FeeOption.Fastest]: "Fastest",
};

const FIXED_FEE_OPTIONS = [FeeOption.Average] as const;

const PRIORITY_FEE_CHAINS: ReadonlySet<Chain> = new Set(
  [...EVMChains, ...UTXOChains, Chain.Cosmos, Chain.Kujira, Chain.Solana].filter((chain) => chain !== Chain.Zcash),
);

export function hasFeePriority(chain: Chain) {
  return PRIORITY_FEE_CHAINS.has(chain);
}

export function getSendFeeOptions(chain: Chain): readonly FeeOption[] {
  return hasFeePriority(chain) ? SEND_FEE_OPTIONS : FIXED_FEE_OPTIONS;
}
