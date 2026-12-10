import { WalletOption } from "@swapkit/helpers";

/**
 * Wallet options that have no working path on a mobile device — either USB/HID
 * hardware that mobile browsers can't talk to, or browser extensions with no
 * mobile counterpart.
 *
 * Wallets like MetaMask, Coinbase, Phantom, TrustWallet are intentionally NOT
 * here: they ship native mobile apps with in-app browsers that inject their
 * provider, so listing them lets users connect from those in-app browsers (and
 * fail loudly with a clear error if opened in a regular mobile browser).
 *
 * EIP-6963 wallets are also kept — they only render when the device actually
 * announces a provider, so the list is self-pruning.
 */
const MOBILE_INCOMPATIBLE_WALLETS = new Set<WalletOption>([
  // Hardware wallets — USB/HID/Bluetooth, no mobile browser path.
  WalletOption.LEDGER,
  WalletOption.TREZOR,
  WalletOption.KEEPKEY,
  WalletOption.KEEPKEY_BEX,

  // Desktop browser extensions with no mobile presence.
  WalletOption.BRAVE,
  WalletOption.KEPLR,
  WalletOption.OKX,
  WalletOption.ONEKEY,
  WalletOption.RADIX_WALLET,
  WalletOption.TALISMAN,
]);

/** UA-based mobile detection — checked once on the client. SSR-safe. */
export function isMobileUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * Returns `false` for a wallet that can't possibly work on mobile devices
 * (hardware, extension-only). Returns `true` for everything else, including
 * "web" wallets that are functional inside their respective mobile in-app
 * browsers — those decisions are deferred to the connect-time error path.
 */
export function isWalletMobileSupported(wallet: WalletOption): boolean {
  return !MOBILE_INCOMPATIBLE_WALLETS.has(wallet);
}

const APP_OPEN_TIMEOUT_MS = 2000;

const WALLET_APP_LINKS: Partial<Record<WalletOption, { injectedKey: string; link: string; fallback?: string }>> = {
  // bkcode.vip only hands Bitget's own domains to the app and sends everything else to its download page
  [WalletOption.BITGET]: {
    fallback: "https://bkcode.vip?action=dapp&url=",
    injectedKey: "bitkeep",
    link: "bitkeep://bkconnect?action=dapp&url=",
  },
  [WalletOption.TRUSTWALLET_WEB]: {
    injectedKey: "trustwallet",
    link: "https://link.trustwallet.com/open_url?coin_id=60&url=",
  },
};

export type WalletAppLink = { link: string; fallback?: string };

/**
 * Link that reopens the current page inside the wallet's own app, for a wallet
 * picked on a mobile browser where its provider is not injected. Returns
 * `undefined` when the wallet can connect right here.
 */
export function getWalletAppLink(wallet: WalletOption): WalletAppLink | undefined {
  const appLink = WALLET_APP_LINKS[wallet];
  if (!appLink || typeof window === "undefined") return undefined;
  if (!isMobileUserAgent() || appLink.injectedKey in window) return undefined;

  const page = encodeURIComponent(window.location.href);
  return { fallback: appLink.fallback && `${appLink.fallback}${page}`, link: `${appLink.link}${page}` };
}

/** Opens the wallet app, and the fallback page when the app did not take over in time (not installed). */
export function openWalletApp({ fallback, link }: WalletAppLink) {
  window.location.assign(link);
  if (!fallback) return;

  const timer = setTimeout(() => window.location.assign(fallback), APP_OPEN_TIMEOUT_MS);
  const cancel = () => clearTimeout(timer);
  window.addEventListener("pagehide", cancel, { once: true });
  document.addEventListener("visibilitychange", cancel, { once: true });
}
