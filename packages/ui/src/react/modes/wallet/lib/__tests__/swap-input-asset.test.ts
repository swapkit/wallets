import { describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import { pickSwapInputAsset } from "../swap-input-asset";

const ETH_USDT = "ETH.USDT-0xdac17f958d2ee523a2206206994597c13d831ec7";
const ETH_USDC = "ETH.USDC-0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const PRICES: Record<string, number> = { [ETH_USDC.toLowerCase()]: 1, [ETH_USDT.toLowerCase()]: 1, "eth.eth": 3000 };

const pick = (balances: [string, string][]) =>
  pickSwapInputAsset({
    balances: balances.map(([asset, value]) => AssetValue.from({ asset, value })),
    chain: Chain.Ethereum,
    usdOf: (balance) => (balance.getValue("number") ?? 0) * (PRICES[balance.toString().toLowerCase()] ?? 0),
  })?.toLowerCase();

describe("pickSwapInputAsset", () => {
  test("prefers the gas asset when it is held", () => {
    expect(
      pick([
        [ETH_USDT, "5000"],
        ["ETH.ETH", "0.001"],
      ]),
    ).toBe("eth.eth");
  });

  test("falls back to the highest-value held token when the gas balance is zero", () => {
    expect(
      pick([
        ["ETH.ETH", "0"],
        [ETH_USDT, "10"],
        [ETH_USDC, "250"],
      ]),
    ).toBe(ETH_USDC.toLowerCase());
  });

  test("falls back to the gas asset when nothing is held", () => {
    expect(pick([[ETH_USDT, "0"]])).toBe("eth.eth");
    expect(pick([])).toBe("eth.eth");
  });
});
