import type { Chain, EIP6963ProviderInfo, UTXOScriptType, WalletOption } from "@swapkit/helpers";
import type { Keystore } from "@swapkit/wallet-keystore";
import { create } from "zustand";
import type { SwapKitState } from "./types";

type SwapKitStoreState = SwapKitState & {
  eip6963WalletInfo: EIP6963ProviderInfo | null;
  isInitialized: boolean;
  setInitialized: (initialized: boolean) => void;
  walletRefreshKey: number;
  incrementWalletRefreshKey: () => void;
  isRefreshingBalances: boolean;
  setIsRefreshingBalances: (refreshing: boolean) => void;
  balanceRefreshError: string | null;
  setBalanceRefreshError: (error: string | null) => void;
  walletChainsMap: Partial<Record<WalletOption, Chain[]>>;
  setWalletChains: (wallet: WalletOption, chains: Chain[]) => void;
  derivationPaths: Partial<Record<Chain, string>>;
  setDerivationPaths: (paths: Partial<Record<Chain, string>>) => void;
  forcedScriptTypes: Partial<Record<Chain, UTXOScriptType>>;
  setForcedScriptTypes: (types: Partial<Record<Chain, UTXOScriptType>>) => void;
  // Encrypted only, per chain, so each chain is re-derived from the file it was connected with.
  keystores: Partial<Record<Chain, Keystore>>;
  assignKeystore: (chains: Chain[], keystore: Keystore) => void;
  releaseKeystoreChains: (chains: Chain[]) => void;
  /** Drops what the connected wallet left in the store; the client stays */
  resetConnection: () => void;
};

// What the store reports while its client holds no wallet: at the start, after a disconnect and for a new client
const disconnectedState = {
  cardanoWalletInfo: null,
  derivationPaths: {},
  eip6963WalletInfo: null,
  forcedScriptTypes: {},
  isWalletConnected: false,
  keystores: {},
  walletType: null,
} satisfies Partial<SwapKitStoreState>;

// A disconnect and a new client both land here; the refresh key bump makes wallet-derived data reload
const disconnected = (state: SwapKitStoreState) => ({
  ...disconnectedState,
  walletRefreshKey: state.walletRefreshKey + 1,
});

export const createSwapKitStore = () =>
  create<SwapKitStoreState>((set) => ({
    assignKeystore: (chains, keystore) =>
      set((state) => ({
        keystores: { ...state.keystores, ...Object.fromEntries(chains.map((chain) => [chain, keystore])) },
      })),
    balanceRefreshError: null,
    balances: [],
    ...disconnectedState,
    incrementWalletRefreshKey: () => set((state) => ({ walletRefreshKey: state.walletRefreshKey + 1 })),
    isConnectingWallet: false,
    isInitialized: false,
    isRefreshingBalances: false,
    releaseKeystoreChains: (chains) =>
      set((state) => ({
        keystores: Object.fromEntries(
          Object.entries(state.keystores).filter(([chain]) => !chains.includes(chain as Chain)),
        ),
      })),
    resetConnection: () => set(disconnected),
    setBalanceRefreshError: (balanceRefreshError) => set({ balanceRefreshError }),
    setDerivationPaths: (paths) => set((state) => ({ derivationPaths: { ...state.derivationPaths, ...paths } })),
    setForcedScriptTypes: (types) => set((state) => ({ forcedScriptTypes: { ...state.forcedScriptTypes, ...types } })),
    setInitialized: (isInitialized) => set({ isInitialized }),
    setIsConnectingWallet: (isConnectingWallet) => set({ isConnectingWallet }),
    setIsRefreshingBalances: (isRefreshingBalances) => set({ isRefreshingBalances }),
    // A new client holds no wallets and is connecting none, so the connection state of the one it replaces goes with it
    setSwapKit: (swapKit) =>
      set((state) =>
        state.swapKit === swapKit ? state : { ...disconnected(state), isConnectingWallet: false, swapKit },
      ),
    setWalletChains: (wallet, chains) =>
      set((state) => ({ walletChainsMap: { ...state.walletChainsMap, [wallet]: chains } })),
    setWalletState: ({ connected, type, eip6963Info, cardanoWalletInfo }) =>
      set((state) => ({
        cardanoWalletInfo: cardanoWalletInfo === undefined ? state.cardanoWalletInfo : cardanoWalletInfo,
        eip6963WalletInfo: eip6963Info === undefined ? state.eip6963WalletInfo : eip6963Info,
        isWalletConnected: connected,
        walletType: type,
      })),
    swapKit: null,
    walletChainsMap: {},
    walletRefreshKey: 0,
  }));
