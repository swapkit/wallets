import { type Chain, type ChainWallet, WalletOption } from "@swapkit/helpers";

export type ConnectedWallet = { address: string; walletType: ChainWallet<Chain>["walletType"] };

type WidgetWallet = Pick<ChainWallet<Chain>, "walletType"> & { walletAppName?: string };

type WalletsRecord = Partial<Record<Chain, Pick<ChainWallet<Chain>, "address" | "walletType"> | undefined>>;

export function connectedWalletsKey(wallets: WalletsRecord) {
  return Object.entries(wallets)
    .filter(([, wallet]) => wallet?.address)
    .map(([chain, wallet]) => `${chain}:${wallet?.address}:${wallet?.walletType}`)
    .join(",");
}

export function buildConnectedWallets(wallets: WalletsRecord) {
  const connectedWallets = new Map<Chain, ConnectedWallet>();

  for (const [chain, wallet] of Object.entries(wallets)) {
    if (!wallet?.address) continue;
    connectedWallets.set(chain as Chain, { address: wallet.address, walletType: wallet.walletType });
  }

  return connectedWallets;
}

// The client merges a new wallet over the previous one, so other wallets can carry a stale WalletConnect app name
export function getWalletAppName(wallet?: WidgetWallet) {
  if (!wallet) return "unknown";
  return (wallet.walletType === WalletOption.WALLETCONNECT && wallet.walletAppName) || wallet.walletType;
}
