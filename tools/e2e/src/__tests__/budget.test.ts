import { describe, expect, test } from "bun:test";
import { addToBudget, parseSpendLimit } from "../budget";

describe("spending limit of a run", () => {
  test("defaults to 50 USD and accepts decimals", () => {
    expect(parseSpendLimit(undefined)).toBe(50);
    expect(parseSpendLimit("12.5")).toBe(12.5);
  });

  test.each(["50 USD", "1,5", "", "0", "-1", "Infinity"])("refuses %p as a limit", (value) => {
    expect(() => parseSpendLimit(value)).toThrow("E2E_MAX_SPEND_USD");
  });

  test("allows swaps up to the limit and refuses the one that goes over it", () => {
    expect(addToBudget({ limit: 50, spent: 30, usd: 20 })).toBe(50);
    expect(() => addToBudget({ limit: 50, spent: 30, usd: 20.01 })).toThrow("Refusing to swap");
  });

  test("refuses a swap without a price or with an unreadable total", () => {
    expect(() => addToBudget({ limit: 50, spent: 0, usd: 0 })).toThrow("no price");
    expect(() => addToBudget({ limit: 50, spent: 0, usd: Number.NaN })).toThrow("no price");
    expect(() => addToBudget({ limit: 50, spent: Number.NaN, usd: 1 })).toThrow("Refusing to swap");
  });
});
