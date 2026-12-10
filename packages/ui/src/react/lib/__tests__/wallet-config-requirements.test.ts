import { describe, expect, test } from "bun:test";
import { WalletOption } from "@swapkit/helpers";
import { detectMissingWalletConfig, getDisallowedWallets } from "../wallet-config-requirements";

describe("wallet config requirements", () => {
  test("only WalletConnect needs a WalletConnect Project ID, not Trust Wallet", () => {
    const config = { apiKeys: { walletConnectProjectId: "" } };
    const summaries = detectMissingWalletConfig(config, [WalletOption.WALLETCONNECT, WalletOption.TRUSTWALLET_WEB]);

    expect(summaries.map((summary) => summary.wallet)).toEqual([WalletOption.WALLETCONNECT]);
    expect(summaries[0]?.missingRequired.map((field) => field.path)).toEqual(["apiKeys.walletConnectProjectId"]);

    const disallowed = getDisallowedWallets(config);
    expect(disallowed.has(WalletOption.WALLETCONNECT)).toBe(true);
    expect(disallowed.has(WalletOption.TRUSTWALLET_WEB)).toBe(false);
  });

  test("disallows wallets from the current config state", () => {
    const disallowed = getDisallowedWallets({
      apiKeys: { passkeys: "", walletConnectProjectId: "project-id", xaman: "" },
      integrations: { radix: { applicationName: "", applicationVersion: "", dAppDefinitionAddress: "" } },
    });

    expect(disallowed.has(WalletOption.WALLETCONNECT)).toBe(false);
    expect(disallowed.has(WalletOption.TRUSTWALLET_WEB)).toBe(false);
    expect(disallowed.has(WalletOption.XAMAN)).toBe(true);
    expect(disallowed.has(WalletOption.PASSKEYS)).toBe(true);
    expect(disallowed.has(WalletOption.KEEPKEY)).toBe(false);
    expect(disallowed.has(WalletOption.RADIX_WALLET)).toBe(true);
  });

  test("requires a manifest URL for TON Connect", () => {
    expect(WalletOption.TON_CONNECT).toBe("TON_CONNECT");
    expect(getDisallowedWallets({ integrations: {} }).has(WalletOption.TON_CONNECT)).toBe(true);
    expect(
      getDisallowedWallets({
        integrations: { tonConnect: { manifestUrl: "https://example.com/tonconnect-manifest.json" } },
      }).has(WalletOption.TON_CONNECT),
    ).toBe(false);
  });

  test("requires a dApp identifier for the Ledger Wallet Provider, the API key stays optional", () => {
    expect(getDisallowedWallets({}).has(WalletOption.LEDGER_WALLET_PROVIDER)).toBe(true);
    expect(
      getDisallowedWallets({ integrations: { ledgerWalletProvider: { apiKey: "", dAppIdentifier: "my-dapp" } } }).has(
        WalletOption.LEDGER_WALLET_PROVIDER,
      ),
    ).toBe(false);

    const [summary] = detectMissingWalletConfig({ integrations: {} }, [WalletOption.LEDGER_WALLET_PROVIDER]);
    expect(summary?.missingRequired.map((field) => field.path)).toEqual([
      "integrations.ledgerWalletProvider.dAppIdentifier",
    ]);
    expect(summary?.missingRecommended.map((field) => field.path)).toEqual([
      "integrations.ledgerWalletProvider.apiKey",
    ]);
  });
});
