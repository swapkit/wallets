import { afterEach, describe, expect, test } from "bun:test";
import { WalletOption } from "@swapkit/helpers";
import { getWalletAppLink } from "../mobile-wallet-support";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)";
const globals = globalThis as { window?: unknown; navigator?: unknown };
const original = { navigator: globals.navigator, window: globals.window };

function mockBrowser(userAgent: string, extra: Record<string, unknown> = {}) {
  globals.navigator = { userAgent };
  globals.window = { location: { href: "https://app.example.com/swap?from=BTC.BTC&to=ETH.ETH" }, ...extra };
}

afterEach(() => {
  globals.navigator = original.navigator;
  globals.window = original.window;
});

describe("getWalletAppLink", () => {
  test("reopens the current page in the Bitget app from a mobile browser", () => {
    mockBrowser(IPHONE);

    const page = "https%3A%2F%2Fapp.example.com%2Fswap%3Ffrom%3DBTC.BTC%26to%3DETH.ETH";
    expect(getWalletAppLink(WalletOption.BITGET)).toEqual({
      fallback: `https://bkcode.vip?action=dapp&url=${page}`,
      link: `bitkeep://bkconnect?action=dapp&url=${page}`,
    });
  });

  test("connects in place inside the Bitget app and on desktop", () => {
    mockBrowser(IPHONE, { bitkeep: {} });
    expect(getWalletAppLink(WalletOption.BITGET)).toBeUndefined();

    mockBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)");
    expect(getWalletAppLink(WalletOption.BITGET)).toBeUndefined();
  });

  test("reopens the current page in the Trust Wallet app unless its provider is injected", () => {
    mockBrowser(IPHONE);
    expect(getWalletAppLink(WalletOption.TRUSTWALLET_WEB)).toEqual({
      fallback: undefined,
      link: "https://link.trustwallet.com/open_url?coin_id=60&url=https%3A%2F%2Fapp.example.com%2Fswap%3Ffrom%3DBTC.BTC%26to%3DETH.ETH",
    });

    mockBrowser(IPHONE, { trustwallet: {} });
    expect(getWalletAppLink(WalletOption.TRUSTWALLET_WEB)).toBeUndefined();
  });
});
