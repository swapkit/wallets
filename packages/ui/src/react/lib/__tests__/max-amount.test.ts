import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { getMaxAmountOption, shortenAmountDecimals } from "../max-amount";

const ETH_USDT = "ETH.USDT-0XDAC17F958D2EE523A2206206994597C13D831EC7";

const option = (asset: string, value: string, isWalletConnected = true) =>
  getMaxAmountOption({ asset, balance: AssetValue.from({ asset, value }), isWalletConnected });

describe("getMaxAmountOption", () => {
  test("uses the full balance without sweep for tokens", () => {
    expect(option(ETH_USDT, "125.5")).toEqual({ amount: "125.5", enableSweep: false });
  });

  test("enables sweep for gas assets on sweep chains", () => {
    expect(option("BTC.BTC", "0.015")).toEqual({ amount: "0.015", enableSweep: true });
    expect(option("TON.TON", "3")).toEqual({ amount: "3", enableSweep: true });
  });

  test("is unavailable for gas assets the backend cannot sweep", () => {
    expect(option("ETH.ETH", "1")).toBeNull();
    expect(option("SOL.SOL", "1")).toBeNull();
  });

  test("is unavailable without a positive balance or a connected wallet", () => {
    expect(option("BTC.BTC", "0")).toBeNull();
    expect(option(ETH_USDT, "10", false)).toBeNull();
    expect(getMaxAmountOption({ asset: "BTC.BTC", balance: null, isWalletConnected: true })).toBeNull();
  });
});

describe("shortenAmountDecimals", () => {
  test("cuts extra decimals without rounding up", () => {
    expect(shortenAmountDecimals("9.968077240621161812")).toBe("9.96807");
    expect(shortenAmountDecimals("0.99999999")).toBe("0.999999");
    expect(shortenAmountDecimals("1234.56789")).toBe("1234.56");
  });

  test("keeps the integer part and small amounts readable", () => {
    expect(shortenAmountDecimals("123456789.123456")).toBe("123456789");
    expect(shortenAmountDecimals("0.000000123456789")).toBe("0.000000123456");
  });

  test("leaves short amounts untouched", () => {
    expect(shortenAmountDecimals("125.5")).toBe("125.5");
    expect(shortenAmountDecimals("10")).toBe("10");
    expect(shortenAmountDecimals("1.000000001")).toBe("1");
  });
});
