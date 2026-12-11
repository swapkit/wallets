import { describe, expect, test } from "bun:test";
import { AssetValue } from "@swapkit/helpers";

import { formatTokenAmountExact, formatTokenAmountWithTicker } from "../format-token-amount-exact";

const eth = (value: string) => AssetValue.from({ asset: "ETH.ETH", value });

describe("formatTokenAmountExact", () => {
  test("keeps every integer digit and groups thousands", () => {
    expect(formatTokenAmountExact("12581.37")).toBe("12,581.37");
    expect(formatTokenAmountExact("98765432109.87")).toBe("98,765,432,109.87");
    expect(formatTokenAmountExact("98765432109.876543", 4)).toBe("98,765,432,109.87");
    expect(formatTokenAmountExact("123456789")).toBe("123,456,789");
  });

  test("limits decimals of values above one to the significant target, at least two", () => {
    expect(formatTokenAmountExact("21.1101")).toBe("21.1101");
    expect(formatTokenAmountExact("21.110199")).toBe("21.1101");
    expect(formatTokenAmountExact("21.1101", 4)).toBe("21.11");
    expect(formatTokenAmountExact("1.23456789")).toBe("1.23456");
    expect(formatTokenAmountExact("1.999999", 4)).toBe("1.999");
  });

  test("keeps significant digits of values below one", () => {
    expect(formatTokenAmountExact("0.00131477")).toBe("0.00131477");
    expect(formatTokenAmountExact("0.00131477", 4)).toBe("0.001314");
    expect(formatTokenAmountExact("0.5")).toBe("0.5");
  });

  test("strips trailing zeros and formats zero", () => {
    expect(formatTokenAmountExact("0")).toBe("0");
    expect(formatTokenAmountExact("0.000")).toBe("0");
    expect(formatTokenAmountExact("12.5000")).toBe("12.5");
    expect(formatTokenAmountExact("100.00")).toBe("100");
  });

  test("shows dust exactly instead of rounding it to zero", () => {
    expect(formatTokenAmountExact("0.000000000000000001")).toBe("0.000000000000000001");
    expect(formatTokenAmountExact("1e-8")).toBe("0.00000001");
    expect(formatTokenAmountExact("1.5e3")).toBe("1,500");
  });

  test("reads 18-decimal AssetValues without float loss", () => {
    expect(formatTokenAmountExact(eth("98765432109.876543210987654321"))).toBe("98,765,432,109.87");
    expect(formatTokenAmountExact(eth("0.000000000000000001"))).toBe("0.000000000000000001");
    expect(formatTokenAmountExact(eth("0.123456789012345678"), 8)).toBe("0.12345678");
    expect(formatTokenAmountExact(eth("0"))).toBe("0");
  });

  test("can skip grouping for input fields", () => {
    expect(formatTokenAmountExact("98765432109.876543", 8, { grouping: false })).toBe("98765432109.87");
    expect(formatTokenAmountExact("1234.5678", 8, { grouping: false })).toBe("1234.5678");
  });

  test("keeps the sign of negative values", () => {
    expect(formatTokenAmountExact("-1234.5")).toBe("-1,234.5");
    expect(formatTokenAmountExact("-0.0")).toBe("0");
  });
});

describe("formatTokenAmountWithTicker", () => {
  test("appends the ticker to the exact amount", () => {
    expect(formatTokenAmountWithTicker(eth("1.23456789"))).toBe("1.23456 ETH");
    expect(formatTokenAmountWithTicker(eth("1.23456789"), 8)).toBe("1.2345678 ETH");
    expect(formatTokenAmountWithTicker(eth("0"))).toBe("0 ETH");
  });
});
