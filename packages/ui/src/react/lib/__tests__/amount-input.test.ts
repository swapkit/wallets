import { describe, expect, test } from "bun:test";

import { isPlainAmount, parseAmountInput, toPlainAmount } from "../amount-input";

describe("parseAmountInput", () => {
  test("keeps valid amounts as typed", () => {
    expect(parseAmountInput("")).toBe("");
    expect(parseAmountInput("0.05")).toBe("0.05");
    expect(parseAmountInput("1.")).toBe("1.");
    expect(parseAmountInput(".5")).toBe("0.5");
  });

  test("rejects a second decimal point instead of moving it", () => {
    expect(parseAmountInput("1.2.5")).toBeNull();
    expect(parseAmountInput(".1.5")).toBeNull();
    expect(parseAmountInput("1,000.5")).toBeNull();
  });

  test("rejects letters and symbols", () => {
    expect(parseAmountInput("1e5")).toBeNull();
    expect(parseAmountInput("-3")).toBeNull();
  });

  test("accepts a comma and arabic or persian digits", () => {
    expect(parseAmountInput("1,5")).toBe("1.5");
    expect(parseAmountInput("٠٫٥")).toBe("0.5");
    expect(parseAmountInput("۱۲۳")).toBe("123");
  });

  test("plain amounts from the URL never take a comma", () => {
    expect(isPlainAmount("1000.5")).toBe(true);
    expect(isPlainAmount("1,000")).toBe(false);
    expect(isPlainAmount(".")).toBe(false);
    expect(isPlainAmount("")).toBe(true);
  });

  test("flipped quote amounts never use scientific notation", () => {
    expect(toPlainAmount(5e-7)).toBe("0.0000005");
    expect(toPlainAmount(1234.5)).toBe("1234.5");
    expect(toPlainAmount(null)).toBe("");
  });
});
