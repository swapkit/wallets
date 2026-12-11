import { type AssetValue, Chain, CosmosChains, EVMChains, UTXOChains, WalletOption } from "@swapkit/helpers";

// Wallets whose transfer reaches the SDK toolbox untouched on every chain they support, so `sweep` drains the gas balance minus the fee.
const SWEEP_WALLETS: ReadonlySet<WalletOption> = new Set([
  WalletOption.BRAVE,
  WalletOption.CIP30,
  WalletOption.COINBASE_WEB,
  WalletOption.EIP6963,
  WalletOption.KEYSTORE,
  WalletOption.LEDGER,
  WalletOption.METAMASK,
  WalletOption.PASSKEYS,
  WalletOption.TREZOR,
  WalletOption.TRONLINK,
  WalletOption.WALLET_SELECTOR,
]);

const SWEEP_CHAINS: ReadonlySet<Chain> = new Set([
  ...CosmosChains,
  ...EVMChains,
  ...UTXOChains,
  Chain.Aptos,
  Chain.Cardano,
  Chain.Hype,
  Chain.Near,
  Chain.Polkadot,
  Chain.Quantus,
  Chain.Ripple,
  Chain.Solana,
  Chain.Starknet,
  Chain.Stellar,
  Chain.Sui,
  Chain.Ton,
  Chain.Tron,
]);

export function canSendMax({ balance, walletType }: { balance: AssetValue; walletType: WalletOption | null }) {
  if (!balance.isGasAsset) return true;
  return !!walletType && SWEEP_WALLETS.has(walletType) && SWEEP_CHAINS.has(balance.chain);
}

export function getSweepReceiveAmount({ amount, fee }: { amount: AssetValue; fee: AssetValue | null | undefined }) {
  return fee?.gt(0) && amount.gt(fee) ? amount.sub(fee) : null;
}
