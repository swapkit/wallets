import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { getBalanceUsd } from "../balance";

const eth = (value: string) => AssetValue.from({ asset: "ETH.ETH", value });

describe("getBalanceUsd", () => {
  test("multiplies the balance by its known price", () => {
    expect(getBalanceUsd(eth("0.5"), new Map([["ETH.ETH", { priceUSD: 2000 }]]))).toBe(1000);
  });

  test("returns null while the price is unknown", () => {
    expect(getBalanceUsd(eth("0.5"), new Map())).toBeNull();
  });
});
