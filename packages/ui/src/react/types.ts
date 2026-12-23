import type {
  AssetValue,
  Chain,
  ChainWallet,
  EIP6963ProviderInfo,
  LocalModeConfig,
  SKConfigState,
  TokenCategory,
  UTXOChain,
  WalletOption,
} from "@swapkit/helpers";
import type { KeystoreDerivationPathMapOrIndex } from "@swapkit/wallet-keystore";
import type { GetExtendedPublicKey } from "@swapkit/wallets";
import type { CardanoWalletInfo } from "@swapkit/wallets/cardano";
import type { SwapKitClient } from "../swapkit-types";
import type { LedgerWalletProviderConfig } from "./lib/ledger-wallet-provider";
import type { BlockbookChain, STUDIO_API_KEYS } from "./lib/widget-sdk-config";

export type KeystoreDerivation = KeystoreDerivationPathMapOrIndex;

export type KeystoreFile = {
  keystore: import("@swapkit/wallets/keystore").Keystore | null;
  file: File;
  chains: Chain[];
};

/** What the widget shows for a wallet found in the page instead of picked from its own list */
export type DiscoveredWalletInfo = Pick<EIP6963ProviderInfo, "icon" | "name">;

export interface SwapKitState {
  swapKit: SwapKitClient | null;
  walletType: WalletOption | null;
  isWalletConnected: boolean;
  isConnectingWallet: boolean;
  eip6963WalletInfo: EIP6963ProviderInfo | null;
  cardanoWalletInfo: CardanoWalletInfo | null;

  setSwapKit: (swapKit: SwapKitClient | null) => void;
  /** A wallet info left out keeps its stored value; pass null to clear it */
  setWalletState: (state: {
    connected: boolean;
    type: WalletOption | null;
    eip6963Info?: EIP6963ProviderInfo | null;
    cardanoWalletInfo?: CardanoWalletInfo | null;
  }) => void;
  setIsConnectingWallet: (isConnectingWallet: boolean) => void;
}

export type UseSwapQuoteParams = {
  inputAsset: string | null;
  outputAsset: string | null;
  amount: string;
  enableSweep?: boolean;
  slippage?: number | null;
};

export type UseFilteredSortedAssetsFilters = {
  category?: TokenCategory;
  searchQuery?: string;
  selectedNetworks?: Chain[];
  includeBalances?: boolean;
};

export type BalanceDetails = { balance: AssetValue; wallet: ChainWallet<Chain>; chain: Chain; identifier: string };

export type ControlsStoreFieldValues = {
  apiBaseUrl: string;
  widgetId: string;
  widgetKey: string;

  // API Key authentication (alternative to widget key)
  useApiKeyAuth: boolean;
  apiKey: string;

  // V3 swap flow setting
  useV3SwapFlow: boolean;

  // Developer mode settings
  developMode: boolean;
  devApiUrl: string;

  // Local mode — routes quote/swap requests to locally running services.
  // Studio-only: the toggle is shown only when the studio is served from
  // localhost. Mirrors @swapkit/helpers' SKConfig.localMode 1:1 so the
  // apply-effect is a straight `SKConfig.set({ localMode })`.
  localMode: LocalModeConfig;

  // Extra request parameters merged into the /quote and /swap request bodies.
  // Raw JSON text as typed in the studio; parsed (and validated) at the point
  // of use. Studio-only escape hatch for testing backend request params —
  // offered only where dev tooling is enabled (non-production NODE_ENV builds
  // plus the deployed dev/stage studio hosts), and applied only while the
  // toggle is on. Requests keep going to the configured API / Dev API endpoints.
  quoteParams: string;
  swapParams: string;
  requestParamsEnabled: boolean;

  // Default input / output assets the embedded widget should start with.
  // Stored as the full asset identifier string ("BTC.BTC",
  // "ETH.USDT-0X…"). Empty string = no default; let the widget auto-pick.
  inputAsset: string;
  outputAsset: string;
  logoUrl: string;
  showLogo: boolean;

  // Wallet configuration
  enabledWalletOptions: WalletOption[] | "all";

  allowDerivationSelection: boolean;

  modes: WidgetMode[];

  // Chain configuration — restricts the chain set the widget operates on.
  // Empty array means "no chains"; the studio renders that as a hard-blocked
  // state. "all" means no restriction (the default).
  enabledChains: Chain[] | "all";

  // SDK-level wallet/integration credentials. Shape mirrors @swapkit/helpers'
  // SKConfigState 1:1 so the apply-effect is a straight `SKConfig.set({ apiKeys, integrations })`.
  // Persisted alongside the rest of the form via the same `formValues` localStorage entry.
  apiKeys: Record<(typeof STUDIO_API_KEYS)[number], string>;
  blockchairApiUrl: string;
  rpcUrls: Partial<Record<Chain, string>>;
  utxoDataProviders: Partial<Record<BlockbookChain, string>>;
  integrations: {
    coinbase: { appName: string; appLogoUrl: string };
    trezor: { appName: string; appIcon: string };
    keepKey: { name: string; imageUrl: string; basePath: string; url: string };
    ledgerWalletProvider: { apiKey: string; dAppIdentifier: string };
    radix: {
      dAppDefinitionAddress: string;
      applicationName: string;
      applicationVersion: string;
      // Network fields are strings in the form (text inputs); coerced to the
      // required types when forwarded to SKConfig.
      networkId: string;
      networkName: string;
      dashboardBase: string;
    };
    tonConnect: { manifestUrl: string };
  };

  // Simplified theme colors in HSL format: "H S% L%" or "H S% L% / A"
  colorPrimary: string; // --sk-bg (background)
  colorSecondary: string; // --sk-bg-surface (surface)
  colorPrimaryButton: string; // --sk-ui-primary-button (primary button background)
  colorPrimaryButtonText: string; // --sk-ui-primary-button-text (text on primary buttons)
  colorAccent: string; // --sk-ui-accent (brand/accent color)
  colorBgHover: string; // --sk-bg-hover (subtle)
  colorBgActive: string; // --sk-bg-active (pressed/active state)
  colorBgOverlay: string; // --sk-bg-overlay (modal overlay)
  colorBorder: string; // --sk-ui-border
  colorText?: string; // --sk-ui-primary-foreground (main text)
  colorMutedText?: string; // --sk-ui-muted-foreground (subtle text)
  colorSuccess?: string; // --sk-ui-success-foreground
  colorWarning?: string; // --sk-ui-warning-foreground
  colorError?: string; // --sk-ui-error-foreground
  colorInfo?: string; // --sk-ui-info-foreground
  borderRadius: string; // --sk-ui-radius (base radius token)
  fontFamily: string; // --sk-ui-font-family (root font stack)
};

/**
 * Unified wallet representation that works for both static WalletOption wallets
 * and dynamically discovered EIP-6963 wallets.
 */
export type WalletDescriptor = {
  /** Unique identifier - WalletOption enum value OR "eip6963:{uuid}" */
  id: string;
  /** Discriminator for wallet type */
  type: "static" | "eip6963" | "cip30";
  /** Display name shown in UI */
  displayName: string;
  /** Icon URL or data URI */
  iconUrl: string;
  /** The WalletOption enum value (for EIP-6963: WalletOption.EIP6963) */
  walletOption: WalletOption;
  /** Chains this wallet supports */
  supportedChains: Chain[];
  /** Optional hardware xpub discovery hook exposed by the wallet package */
  getExtendedPublicKey?: GetExtendedPublicKey;
  /** EIP-6963 provider instance (only present when type === 'eip6963') */
  eip6963Provider?: any;
  /** Original EIP-6963 info (only present when type === 'eip6963') */
  eip6963Info?: EIP6963ProviderInfo;
  /** Cardano wallet found in the page (only present when type === 'cip30') */
  cardanoWallet?: CardanoWalletInfo;
};

/**
 * Configuration for which wallets to show in the UI.
 * - Array of WalletOption: only show these wallets
 * - 'all': show all wallets (default)
 * - 'none': disable wallet connection
 * - { include: [...] }: explicit include list
 * - { exclude: [...] }: show all except these
 */
export type WalletConfig = WalletOption[] | "all" | "none" | { include: WalletOption[] } | { exclude: WalletOption[] };

/**
 * Configuration for which chains the widget should operate on. Mirrors
 * WalletConfig shape so consumers learn one mental model.
 * - `Chain[]`: explicit list
 * - `"all"`: every API-supported chain (default)
 * - `{ include: [...] }` / `{ exclude: [...] }`: allow/blocklist forms
 */
export type ChainConfig = Chain[] | "all" | { include: Chain[] } | { exclude: Chain[] };

export type WidgetRpcUrls = { [C in keyof NonNullable<SKConfigState["rpcUrls"]>]?: string | string[] };

export type BlockbookProviderConfig = { type: "blockbook"; url: string };

export type WidgetUtxoDataProviders = Partial<Record<UTXOChain, BlockbookProviderConfig>>;

export type WidgetSdkConfig = Pick<SKConfigState, "apiKeys" | "blockchairApiUrl"> & {
  integrations?: SKConfigState["integrations"] & { ledgerWalletProvider?: LedgerWalletProviderConfig };
  rpcUrls?: WidgetRpcUrls;
  utxoDataProviders?: WidgetUtxoDataProviders;
};

export type WidgetPanelMode = "swap" | "limit";
export type WidgetFeatureMode = "wallet";
export type WidgetMode = WidgetPanelMode | WidgetFeatureMode;
