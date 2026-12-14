import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";

import { chainMatchesQuery, getChainName } from "../chain-catalog";

describe("chain names", () => {
  test("uses readable names instead of the SDK ones", () => {
    expect(getChainName(Chain.BinanceSmartChain)).toBe("BNB Chain");
    expect(getChainName(Chain.BitcoinCash)).toBe("Bitcoin Cash");
  });

  test("search matches the chain id, the readable name and the SDK name", () => {
    for (const q of ["bsc", "bnb", "binance", "BinanceSmartChain"]) {
      expect(chainMatchesQuery(Chain.BinanceSmartChain, q)).toBe(true);
    }
    expect(chainMatchesQuery(Chain.Ripple, "ripple")).toBe(true);
    expect(chainMatchesQuery(Chain.BitcoinCash, "bitcoin cash")).toBe(true);
    expect(chainMatchesQuery(Chain.BinanceSmartChain, "solana")).toBe(false);
  });
});
