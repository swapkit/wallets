import { afterEach, describe, expect, test } from "bun:test";
import { Chain, getChainConfig } from "@swapkit/helpers";

import {
  customSdkConfigPatch,
  customUtxoDataProviders,
  isInvalidUrl,
  normalizeRpcUrls,
  normalizeUtxoDataProviders,
  validBlockchairApiUrl,
  validRpcUrl,
  withoutCustomSdkConfig,
} from "../widget-sdk-config";

const ETH_DEFAULTS = getChainConfig(Chain.Ethereum).rpcUrls;

describe("URL validation", () => {
  test("trims valid URLs and rejects the rest, with Blockchair limited to http(s)", () => {
    expect(validRpcUrl(" wss://rpc.example ")).toBe("wss://rpc.example");
    expect(validRpcUrl("rpc.example")).toBe("");
    expect(validRpcUrl(undefined)).toBe("");
    expect(validBlockchairApiUrl("wss://proxy.example")).toBe("");
  });

  test("only a filled-in value can be invalid", () => {
    expect(isInvalidUrl("", validRpcUrl)).toBe(false);
    expect(isInvalidUrl("  ", validRpcUrl)).toBe(false);
    expect(isInvalidUrl(undefined, validRpcUrl)).toBe(false);
    expect(isInvalidUrl("rpc.example", validRpcUrl)).toBe(true);
  });

  test("normalizes a single URL or a list per chain, dropping unknown chains and invalid entries", () => {
    expect(
      normalizeRpcUrls({
        [Chain.Arbitrum]: ["x", " wss://b ", "wss://b"],
        [Chain.Base]: "",
        [Chain.Ethereum]: "https://a.example",
        NOPE: "https://x.example",
      } as never),
    ).toEqual({ [Chain.Arbitrum]: ["wss://b"], [Chain.Ethereum]: ["https://a.example"] });
  });
});

describe("customSdkConfigPatch", () => {
  const config = {
    apiKeys: { blockchair: " bc-key ", blockfrost: " bf-key ", walletConnectProjectId: "wc" },
    blockchairApiUrl: "https://proxy.example",
    rpcUrls: { [Chain.Ethereum]: [" https://a.example ", ETH_DEFAULTS[0] as string] },
  };

  test("is skipped unless enabled", () => {
    expect(customSdkConfigPatch(config, false)).toBeUndefined();
    expect(customSdkConfigPatch(config, undefined)).toBeUndefined();
  });

  test("puts the custom RPCs before the SDK defaults", () => {
    expect(customSdkConfigPatch(config, true)).toEqual({
      apiKeys: { blockchair: "bc-key", blockfrost: "bf-key" },
      blockchairApiUrl: "https://proxy.example",
      rpcUrls: { [Chain.Ethereum]: ["https://a.example", ...ETH_DEFAULTS] },
    });
  });

  test("is skipped when nothing usable is set", () => {
    expect(
      customSdkConfigPatch(
        { apiKeys: { blockchair: " ", blockfrost: " " }, blockchairApiUrl: "proxy", rpcUrls: {} },
        true,
      ),
    ).toBeUndefined();
  });
});

describe("withoutCustomSdkConfig", () => {
  test("keeps everything but the custom infrastructure fields", () => {
    const integrations = { tonConnect: { manifestUrl: "https://ton.example/manifest.json" } };
    expect(
      withoutCustomSdkConfig({
        apiKeys: { blockchair: "k", blockfrost: "f", walletConnectProjectId: "wc" },
        blockchairApiUrl: "https://proxy.example",
        integrations,
        rpcUrls: { [Chain.Ethereum]: "https://a.example" },
        utxoDataProviders: { [Chain.Bitcoin]: { type: "blockbook", url: "https://btc.example" } },
      }),
    ).toEqual({ apiKeys: { walletConnectProjectId: "wc" }, integrations });
    expect(withoutCustomSdkConfig({ apiKeys: { blockchair: "k" }, rpcUrls: {} })).toEqual({});
  });
});

describe("Blockbook UTXO data providers", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("keep Blockbook-capable chains with a valid http(s) URL", () => {
    expect(
      normalizeUtxoDataProviders({
        [Chain.Bitcoin]: { type: "blockbook", url: " https://btc.example " },
        [Chain.BitcoinCash]: { type: "blockbook", url: "https://bch.example" },
        [Chain.Dash]: { type: "blockbook", url: "wss://dash.example" },
        [Chain.Dogecoin]: { type: "other", url: "https://doge.example" },
        [Chain.Ethereum]: { type: "blockbook", url: "https://eth.example" },
        [Chain.Litecoin]: { type: "blockbook", url: "http://ltc.example" },
        [Chain.Zcash]: { type: "blockbook", url: "https://zec.example" },
      } as never),
    ).toEqual({
      [Chain.Bitcoin]: { type: "blockbook", url: "https://btc.example" },
      [Chain.BitcoinCash]: { type: "blockbook", url: "https://bch.example" },
      [Chain.Litecoin]: { type: "blockbook", url: "http://ltc.example" },
      [Chain.Zcash]: { type: "blockbook", url: "https://zec.example" },
    });
  });

  const config = {
    utxoDataProviders: { [Chain.Bitcoin]: { type: "blockbook" as const, url: "https://btc.example/" } },
  };

  test("are skipped unless enabled or when none is usable", async () => {
    expect(await customUtxoDataProviders(config, false)).toBeUndefined();
    expect(await customUtxoDataProviders({ utxoDataProviders: {} }, true)).toBeUndefined();
  });

  test("become SDK providers that query the configured Blockbook", async () => {
    const requested: string[] = [];
    globalThis.fetch = ((input: RequestInfo | URL) => {
      requested.push(String(input));
      return Promise.resolve(new Response(JSON.stringify({ blockbook: { bestHeight: 1 } })));
    }) as typeof fetch;

    const providers = await customUtxoDataProviders(config, true);
    expect(Object.keys(providers ?? {})).toEqual([Chain.Bitcoin]);
    await providers?.[Chain.Bitcoin]?.getBlockHeight().catch(() => undefined);
    expect(requested[0]).toStartWith("https://btc.example/api/v2");
  });

  test("are the same provider each time a chain's Blockbook is configured again", async () => {
    const first = await customUtxoDataProviders(config, true);
    const again = await customUtxoDataProviders(config, true);
    const other = await customUtxoDataProviders(
      { utxoDataProviders: { [Chain.Bitcoin]: { type: "blockbook", url: "https://other.example" } } },
      true,
    );

    expect(again?.[Chain.Bitcoin]).toBe(first?.[Chain.Bitcoin]);
    expect(other?.[Chain.Bitcoin]).not.toBe(first?.[Chain.Bitcoin]);
  });
});
