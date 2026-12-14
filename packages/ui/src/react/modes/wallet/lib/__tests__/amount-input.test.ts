import { describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import { decimalToUnits, getAssetDecimals, normalizeAmountInput, parseSendAmount } from "../amount-input";

const atom = (value: string) => AssetValue.from({ chain: Chain.Cosmos, value });

describe("decimalToUnits", () => {
  test("converts typed input to base units", () => {
    expect(decimalToUnits("1.5", 6)).toBe(1_500_000n);
    expect(decimalToUnits(".5", 6)).toBe(500_000n);
    expect(decimalToUnits("2.", 6)).toBe(2_000_000n);
  });

  test("rejects empty, malformed or over-precise input", () => {
    expect(decimalToUnits("", 6)).toBeNull();
    expect(decimalToUnits(".", 6)).toBeNull();
    expect(decimalToUnits("1,5", 6)).toBeNull();
    expect(decimalToUnits("0.0000001", 6)).toBeNull();
  });
});

describe("normalizeAmountInput", () => {
  test("accepts partial decimals and turns a comma into a point", () => {
    expect(normalizeAmountInput("", 6)).toBe("");
    expect(normalizeAmountInput(".", 6)).toBe(".");
    expect(normalizeAmountInput("1,", 6)).toBe("1.");
    expect(normalizeAmountInput("1,25", 6)).toBe("1.25");
  });

  test("rejects non-numeric input and more decimals than the asset has", () => {
    expect(normalizeAmountInput("1a", 6)).toBeNull();
    expect(normalizeAmountInput("1.2.3", 6)).toBeNull();
    expect(normalizeAmountInput("-1", 6)).toBeNull();
    expect(normalizeAmountInput("0.0000001", 6)).toBeNull();
  });
});

describe("parseSendAmount", () => {
  test("builds the amount on the balance's asset", () => {
    const amount = parseSendAmount(atom("10"), "1.5");
    expect(amount?.toString()).toBe(atom("0").toString());
    expect(amount?.getValue("string")).toBe("1.5");
  });

  test("returns null without a balance, for empty or malformed input", () => {
    expect(parseSendAmount(null, "1")).toBeNull();
    expect(parseSendAmount(atom("10"), "")).toBeNull();
    expect(parseSendAmount(atom("10"), "1,5")).toBeNull();
  });
});

describe("getAssetDecimals", () => {
  test("uses the asset's decimals", () => {
    expect(getAssetDecimals(atom("1"))).toBe(6);
  });
});
