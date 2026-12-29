import { describe, expect, test } from "bun:test";
import { addSendFee, addToBudget, parseSpendLimit } from "../budget";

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

describe("limits of a real send", () => {
  const send = { amountUsd: 0.5, feeUsd: 0.2, limit: 10, spent: 1 };

  test("adds up the fees of the run and refuses the send that goes over them", () => {
    expect(addSendFee(send)).toBeCloseTo(1.2);
    expect(() => addSendFee({ ...send, spent: 9.9 })).toThrow("in fees");
  });

  test("refuses too much money, too high a fee and anything unreadable", () => {
    expect(() => addSendFee({ ...send, amountUsd: 2.01 })).toThrow("Refusing to send");
    expect(() => addSendFee({ ...send, feeUsd: 1.01 })).toThrow("Refusing to pay");
    expect(addSendFee({ ...send, feeUsd: 4, maxFeeUsd: 5 })).toBe(5);
    expect(() => addSendFee({ ...send, amountUsd: Number.NaN })).toThrow("Refusing to send");
    expect(() => addSendFee({ ...send, feeUsd: Number.NaN })).toThrow("Refusing to pay");
  });
});
