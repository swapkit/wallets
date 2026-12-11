import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { summarizeChainHoldings } from "../chain-holdings";

const ETH_USDT = "ETH.USDT-0xdac17f958d2ee523a2206206994597c13d831ec7";
const ETH_USDC = "ETH.USDC-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const ETH_DAI = "ETH.DAI-0x6b175474e89094c44da98b954eedeac495271d0f";
const ETH_WBTC = "ETH.WBTC-0x2260fac5e5542a773aa44fbc7c99d6a5c4d0d5c3";
const PRICES: Record<string, number> = {
  [ETH_DAI.toLowerCase()]: 1,
  [ETH_USDC.toLowerCase()]: 1,
  [ETH_USDT.toLowerCase()]: 1,
  [ETH_WBTC.toLowerCase()]: 90000,
  "eth.eth": 3000,
};

const summarize = (balances: [string, string][], prices: Record<string, number> = PRICES) =>
  summarizeChainHoldings({
    balances: balances.map(([asset, value]) => ({ balance: AssetValue.from({ asset, value }) })),
    usdOf: (balance) => (balance.getValue("number") ?? 0) * (prices[balance.toString().toLowerCase()] ?? 0),
  });

const tickers = (result: ReturnType<typeof summarize>) => result.nested.map(({ balance }) => balance.ticker);

describe("summarizeChainHoldings", () => {
  test("a single held asset shows its amount and nests nothing", () => {
    const result = summarize([
      ["ETH.ETH", "0.5"],
      [ETH_USDT, "0"],
    ]);
    expect(result.label).toBe("0.5 ETH");
    expect(result.heldCount).toBe(1);
    expect(result.nested).toEqual([]);
    expect(result.moreCount).toBe(0);
  });

  test("nothing held shows a zero amount of the first asset", () => {
    const result = summarize([
      ["ETH.ETH", "0"],
      [ETH_USDT, "0"],
    ]);
    expect(result.label).toBe("0 ETH");
    expect(result.nested).toEqual([]);
    expect(summarize([]).label).toBe("0");
  });

  test("several held assets are counted, sorted by USD and skip zero balances", () => {
    const result = summarize([
      ["ETH.ETH", "0.001"],
      [ETH_USDT, "21"],
      [ETH_USDC, "0"],
    ]);
    expect(result.label).toBe("2 tokens");
    expect(tickers(result)).toEqual(["USDT", "ETH"]);
    expect(result.nested[0]?.usd).toBe(21);
    expect(result.moreCount).toBe(0);
  });

  test("exactly three held assets are all nested", () => {
    const result = summarize([
      [ETH_USDT, "5"],
      ["ETH.ETH", "1"],
      [ETH_USDC, "10"],
    ]);
    expect(tickers(result)).toEqual(["ETH", "USDC", "USDT"]);
    expect(result.moreCount).toBe(0);
  });

  test("keeps the top three and counts the rest", () => {
    const result = summarize([
      [ETH_DAI, "1"],
      [ETH_USDT, "5"],
      ["ETH.ETH", "1"],
      [ETH_WBTC, "0.01"],
      [ETH_USDC, "10"],
    ]);
    expect(result.label).toBe("5 tokens");
    expect(tickers(result)).toEqual(["ETH", "WBTC", "USDC"]);
    expect(result.moreCount).toBe(2);
  });

  test("keeps the original order when prices are missing", () => {
    const result = summarize(
      [
        [ETH_USDT, "5"],
        ["ETH.ETH", "1"],
        [ETH_USDC, "10"],
        [ETH_DAI, "2"],
      ],
      {},
    );
    expect(tickers(result)).toEqual(["USDT", "ETH", "USDC"]);
    expect(result.moreCount).toBe(1);
  });

  test("treats a non-finite USD value as zero", () => {
    const result = summarizeChainHoldings({
      balances: [
        { balance: AssetValue.from({ asset: ETH_USDT, value: "5" }) },
        { balance: AssetValue.from({ asset: "ETH.ETH", value: "1" }) },
      ],
      usdOf: (balance) => (balance.isGasAsset ? 3000 : Number.NaN),
    });
    expect(tickers(result)).toEqual(["ETH", "USDT"]);
    expect(result.nested[1]?.usd).toBe(0);
  });

  test("keeps an unknown USD value as null and ranks it as zero", () => {
    const result = summarizeChainHoldings({
      balances: [
        { balance: AssetValue.from({ asset: ETH_USDT, value: "5" }) },
        { balance: AssetValue.from({ asset: "ETH.ETH", value: "1" }) },
      ],
      usdOf: (balance) => (balance.isGasAsset ? 3000 : null),
    });
    expect(tickers(result)).toEqual(["ETH", "USDT"]);
    expect(result.nested[1]?.usd).toBeNull();
  });
});
