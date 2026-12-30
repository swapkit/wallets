import { Chain, EVMChains, FeeOption, UTXOChains, WalletOption } from "@swapkit/helpers";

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

const EVM_CHAINS: ReadonlySet<Chain> = new Set(EVMChains);

// Any other wallet has the last word on the fee of an EVM transaction.
const SIGNS_OUR_FEE_WALLETS: ReadonlySet<WalletOption> = new Set([
  WalletOption.KEEPKEY,
  WalletOption.KEYSTORE,
  WalletOption.LEDGER,
  WalletOption.TREZOR,
]);

export function walletSetsFee(chain: Chain, walletType: WalletOption | null) {
  return EVM_CHAINS.has(chain) && !!walletType && !SIGNS_OUR_FEE_WALLETS.has(walletType);
}

export function hasFeePriority(chain: Chain, walletType: WalletOption | null) {
  return PRIORITY_FEE_CHAINS.has(chain) && !walletSetsFee(chain, walletType);
}

export function getSendFeeOptions(chain: Chain, walletType: WalletOption | null): readonly FeeOption[] {
  return hasFeePriority(chain, walletType) ? SEND_FEE_OPTIONS : FIXED_FEE_OPTIONS;
}
