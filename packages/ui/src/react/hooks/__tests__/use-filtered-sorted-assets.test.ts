import { beforeEach, describe, expect, test } from "bun:test";

import { AssetValue, Chain } from "@swapkit/helpers";
import type { SwapToAsset } from "@swapkit/helpers/api";
import { verifiedTokenKey } from "../../lib/verified-tokens";
import { filterAndSortAssets } from "../use-filtered-sorted-assets";
import { resolveTokenSearchAssets } from "../use-token-search";

function makeAssetsByChain(identifiers: string[]): Map<Chain, AssetValue[]> {
  const map = new Map<Chain, AssetValue[]>();
  for (const id of identifiers) {
    const asset = AssetValue.from({ asset: id });
    const chain = asset.chain;
    const chainAssets = map.get(chain) || [];
    chainAssets.push(asset);
    map.set(chain, chainAssets);
  }
  return map;
}

function makeSwapToAsset(identifier: string): SwapToAsset {
  const asset = AssetValue.from({ asset: identifier });
  return {
    chain: asset.chain,
    identifier: asset.toString(),
    providers: [],
    symbol: asset.symbol,
    ticker: asset.ticker,
  };
}

const STATIC_IDENTIFIERS = [
  "ETH.ETH",
  "BTC.BTC",
  "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7",
  "ARB.ETH",
  "ARB.USDC-0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  "BASE.ETH",
  "SOL.SOL",
];

const SWAPTO_ONLY_IDENTIFIER = "ETH.UNI-0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984";

beforeEach(() => {
  const tokenMap = new Map<string, { identifier: string; decimal: number }>();
  for (const id of [...STATIC_IDENTIFIERS, SWAPTO_ONLY_IDENTIFIER]) {
    tokenMap.set(id, { decimal: id.startsWith("ETH.USDC") ? 6 : 18, identifier: id });
  }
  AssetValue.setStaticAssets(tokenMap);
});

describe("filterAndSortAssets", () => {
  describe("filterBySwapTo: true — swapTo-only assets appear in results", () => {
    test("assets in swapTo but NOT in static assetsByChain are included", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);

      const swapToAssets: SwapToAsset[] = [makeSwapToAsset("ETH.ETH"), makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER)];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      expect(resultIdentifiers).toContain(AssetValue.from({ asset: SWAPTO_ONLY_IDENTIFIER }).toString());
      expect(resultIdentifiers).toContain("ETH.ETH");
    });

    test("repeated swapTo entries for the same asset are listed once", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const uni = makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER);
      const swapToAssets: SwapToAsset[] = [
        uni,
        { ...uni, providers: [] },
        { ...uni, identifier: uni.identifier.toLowerCase() },
      ];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "uni",
        selectedNetworks: [],
        swapToAssets,
      });

      expect(result.map((a) => a.toString())).toEqual([AssetValue.from({ asset: SWAPTO_ONLY_IDENTIFIER }).toString()]);
    });

    test("assets NOT in swapTo are excluded", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [makeSwapToAsset("ETH.ETH")];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      expect(resultIdentifiers).toContain("ETH.ETH");
      expect(resultIdentifiers).not.toContain("BTC.BTC");
      expect(resultIdentifiers).not.toContain("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
    });

    test("empty swapToAssets with filterBySwapTo returns no assets", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets: [],
      });

      expect(result).toEqual([]);
    });
  });

  describe("filterBySwapTo: false — full static list returned", () => {
    test("returns all static assets regardless of swapToAssets content", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [makeSwapToAsset("ETH.ETH")];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      for (const id of STATIC_IDENTIFIERS) {
        const normalized = AssetValue.from({ asset: id }).toString();
        expect(resultIdentifiers).toContain(normalized);
      }
    });

    test("returns all static assets when options is undefined", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: undefined,
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets: [],
      });

      expect(result.length).toBe(STATIC_IDENTIFIERS.length);
    });
  });

  describe("network filtering combined with filterBySwapTo", () => {
    test("selectedNetworks restricts to those chains when filterBySwapTo is false", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
      });

      for (const asset of result) {
        expect(asset.chain).toBe(Chain.Ethereum);
      }
      expect(result.length).toBeGreaterThan(0);
    });

    test("selectedNetworks restricts swapTo-filtered results to those chains", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [
        makeSwapToAsset("ETH.ETH"),
        makeSwapToAsset("ARB.ETH"),
        makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER),
      ];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      expect(resultIdentifiers).toContain("ETH.ETH");
      expect(resultIdentifiers).toContain(AssetValue.from({ asset: SWAPTO_ONLY_IDENTIFIER }).toString());
      expect(resultIdentifiers).not.toContain("ARB.ETH");
    });

    test("multiple selected networks return assets from all selected chains", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum, Chain.Bitcoin],
        swapToAssets: [],
      });

      const chains = new Set(result.map((a) => a.chain));
      for (const chain of chains) {
        expect([Chain.Ethereum, Chain.Bitcoin]).toContain(chain);
      }
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe("search query filtering on swapTo-sourced assets", () => {
    test("search by ticker name filters swapTo results", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [
        makeSwapToAsset("ETH.ETH"),
        makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER), // ticker: UNI
      ];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "uni",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      expect(resultIdentifiers).toContain(AssetValue.from({ asset: SWAPTO_ONLY_IDENTIFIER }).toString());
      expect(resultIdentifiers).not.toContain("ETH.ETH");
    });

    test("search by partial identifier filters results", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [
        makeSwapToAsset("ETH.ETH"),
        makeSwapToAsset("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"),
      ];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "usdc",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultIdentifiers = result.map((a) => a.toString());
      expect(resultIdentifiers).toContain("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
      expect(resultIdentifiers).not.toContain("ETH.ETH");
    });

    test("empty search query returns all matching assets", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [makeSwapToAsset("ETH.ETH"), makeSwapToAsset("BTC.BTC")];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets,
      });

      expect(result.length).toBe(2);
    });

    test("search is case-insensitive", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [makeSwapToAsset("ETH.ETH"), makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER)];

      const resultUpper = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "UNI",
        selectedNetworks: [],
        swapToAssets,
      });

      const resultLower = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "uni",
        selectedNetworks: [],
        swapToAssets,
      });

      expect(resultUpper.map((a) => a.toString())).toEqual(resultLower.map((a) => a.toString()));
      expect(resultUpper.length).toBeGreaterThan(0);
    });
  });

  describe("combined network + search + filterBySwapTo", () => {
    test("all three filters work together", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const swapToAssets: SwapToAsset[] = [
        makeSwapToAsset("ETH.ETH"),
        makeSwapToAsset("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"),
        makeSwapToAsset("ARB.USDC-0xaf88d065e77c8cC2239327C5EDb3A432268e5831"),
        makeSwapToAsset("BTC.BTC"),
      ];

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "usdc",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets,
      });

      expect(result.length).toBe(1);
      expect(result[0]?.toString()).toBe("ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
    });
  });

  describe("token search merging", () => {
    test("keeps local order, deduplicates normalized identifiers, and appends api-only assets", () => {
      const assetsByChain = makeAssetsByChain(STATIC_IDENTIFIERS);
      const localResult = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
      });
      const tokenSearchAssets = resolveTokenSearchAssets([
        {
          chainId: "eip155:1",
          decimals: 6,
          identifier: "ETH.USDC-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          logoURI: "https://example.com/usdc.png",
          name: "USD Coin",
          symbol: "USDC-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          ticker: "USDC",
        },
        {
          chainId: "eip155:1",
          decimals: 18,
          identifier: SWAPTO_ONLY_IDENTIFIER,
          logoURI: "https://example.com/uni.png",
          name: "Uniswap Protocol Token",
          symbol: "UNI-0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
          ticker: "UNI",
        },
      ]);

      const result = filterAndSortAssets({
        assetsByChain,
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenSearchAssets,
      });

      expect(result.slice(0, localResult.length).map((asset) => asset.toString())).toEqual(
        localResult.map((asset) => asset.toString()),
      );
      expect(result.filter((asset) => asset.ticker === "USDC").length).toBe(1);
      expect(result.at(-1)?.toString()).toBe(SWAPTO_ONLY_IDENTIFIER);
    });

    test("uses api metadata for decimals, logos, and name searches", () => {
      const [tokenSearchAsset] = resolveTokenSearchAssets([
        {
          chainId: "eip155:1",
          decimals: 18,
          identifier: SWAPTO_ONLY_IDENTIFIER,
          logoURI: "https://example.com/uni.png",
          name: "Uniswap Protocol Token",
          symbol: "UNI-0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
          ticker: "UNI",
        },
      ]);
      expect(tokenSearchAsset?.asset.decimal).toBe(18);
      expect(tokenSearchAsset?.logoURI).toBe("https://example.com/uni.png");

      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "protocol",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenSearchAssets: tokenSearchAsset ? [tokenSearchAsset] : [],
      });

      expect(result.map((asset) => asset.toString())).toEqual([SWAPTO_ONLY_IDENTIFIER]);
    });

    test("keeps searching when the api returns a token without a name", () => {
      const tokenSearchAssets = resolveTokenSearchAssets([
        {
          chainId: "eip155:1",
          decimals: 18,
          identifier: SWAPTO_ONLY_IDENTIFIER,
          name: undefined as unknown as string,
          symbol: "UNI-0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
          ticker: "UNI",
        },
      ]);

      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "zzz",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenSearchAssets,
      });

      expect(result).toEqual([]);
    });
  });

  describe("searching by name", () => {
    test("in a swap-to list, a name match from the api only counts when the pair is routable", () => {
      const tokenSearchAssets = resolveTokenSearchAssets([
        {
          decimals: 6,
          identifier: "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7",
          name: "Tether USD",
          ticker: "USDT",
        },
        { decimals: 18, identifier: SWAPTO_ONLY_IDENTIFIER, name: "Tether Lookalike", ticker: "UNI" },
      ]);

      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "tether",
        selectedNetworks: [],
        swapToAssets: [makeSwapToAsset("ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7")],
        tokenNames: new Map(
          tokenSearchAssets.map(({ asset, name }) => [verifiedTokenKey(asset.toString()), name] as const),
        ),
        tokenSearchAssets,
      });

      expect(result.map((asset) => asset.toString())).toEqual(["ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7"]);
    });

    test("in a swap-to list, a contract keeps the identifier that list accepts", () => {
      const contract = "0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c";
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "eur",
        selectedNetworks: [],
        swapToAssets: [makeSwapToAsset(`ETH.EUROC-${contract}`)],
        tokenSearchAssets: resolveTokenSearchAssets([
          { decimals: 6, identifier: `ETH.EURC-${contract}`, name: "EURC", ticker: "EURC" },
        ]),
      });

      expect(result.map((asset) => asset.ticker)).toEqual(["EUROC"]);
    });

    test("finds static tokens by the name the verified list gives them", () => {
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "tether",
        selectedNetworks: [],
        swapToAssets: [],
        tokenNames: new Map([[verifiedTokenKey("ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7"), "Tether USD"]]),
      });

      expect(result.map((asset) => asset.toString())).toEqual(["ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7"]);
    });
  });

  describe("verified tokens", () => {
    const USDC = "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
    const USDT = "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7";
    const USDCX = "ETH.USDCX-0x0000000000000000000000000000000000000001";

    function apiToken(identifier: string, ticker: string, name = ticker) {
      return { chainId: "eip155:1", decimals: 18, identifier, name, symbol: ticker, ticker };
    }

    test("lists verified tokens first, from the static list and from the api alike", () => {
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenSearchAssets: resolveTokenSearchAssets([apiToken(SWAPTO_ONLY_IDENTIFIER, "UNI")]),
        verifiedTokens: new Set([verifiedTokenKey(USDT), verifiedTokenKey(SWAPTO_ONLY_IDENTIFIER)]),
      });

      expect(result.map((asset) => asset.toString())).toEqual([USDT, SWAPTO_ONLY_IDENTIFIER, "ETH.ETH", USDC]);
    });

    test("lists a verified partial match above an unverified exact ticker match", () => {
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "usdc",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenSearchAssets: resolveTokenSearchAssets([apiToken(USDCX, "USDCX")]),
        verifiedTokens: new Set([verifiedTokenKey(USDCX)]),
      });

      expect(result.map((asset) => asset.toString())).toEqual([USDCX, USDC]);
    });

    test("ranks an exact name match like an exact ticker match", () => {
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: false },
        searchQuery: "tether",
        selectedNetworks: [Chain.Ethereum],
        swapToAssets: [],
        tokenNames: new Map([[verifiedTokenKey("ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7"), "Tether"]]),
        tokenSearchAssets: resolveTokenSearchAssets([apiToken(USDCX, "USDCX", "Tether Lookalike Token")]),
      });

      expect(result.map((asset) => asset.toString())).toEqual([
        "ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7",
        USDCX,
      ]);
    });

    test("orders swap-to results verified first too", () => {
      const result = filterAndSortAssets({
        assetsByChain: makeAssetsByChain(STATIC_IDENTIFIERS),
        balanceLookup: new Map(),
        options: { filterBySwapTo: true },
        searchQuery: "",
        selectedNetworks: [],
        swapToAssets: [makeSwapToAsset(USDC), makeSwapToAsset(SWAPTO_ONLY_IDENTIFIER)],
        verifiedTokens: new Set([verifiedTokenKey(SWAPTO_ONLY_IDENTIFIER)]),
      });

      expect(result.map((asset) => asset.toString())).toEqual([SWAPTO_ONLY_IDENTIFIER, USDC]);
    });
  });
});
