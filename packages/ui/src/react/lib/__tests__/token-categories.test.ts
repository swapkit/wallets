import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { matchesTokenCategory } from "../token-categories";
import { verifiedTokenKey } from "../verified-tokens";

const usdc = AssetValue.from({ asset: "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" });
const stock = AssetValue.from({ asset: "ETH.TSLAX-0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0" });
const rwaKeys = new Set([verifiedTokenKey(stock.toString())]);
const stablecoinKeys = new Set([verifiedTokenKey(usdc.toString())]);

const matches = (asset: AssetValue, category: Parameters<typeof matchesTokenCategory>[0]["category"]) =>
  matchesTokenCategory({ asset, category, rwaKeys, stablecoinKeys });

describe("matchesTokenCategory", () => {
  test("crypto keeps stablecoins and drops real-world assets", () => {
    expect(matches(usdc, "crypto")).toBe(true);
    expect(matches(stock, "crypto")).toBe(false);
  });

  test("stablecoin and rwa only keep their own members", () => {
    expect(matches(usdc, "stablecoin")).toBe(true);
    expect(matches(stock, "stablecoin")).toBe(false);
    expect(matches(stock, "rwa")).toBe(true);
    expect(matches(usdc, "rwa")).toBe(false);
  });
});
