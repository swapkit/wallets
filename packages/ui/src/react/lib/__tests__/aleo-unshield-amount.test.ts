import { describe, expect, test } from "bun:test";
import { getPlannedUnshieldAmount, getResumedUnshieldAmount } from "../aleo-unshield-amount";

const records = (...amounts: bigint[]) => amounts.map((microcredits) => ({ microcredits, spent: false }));

describe("Aleo unshield amount", () => {
  test("announces the largest record, less the reserve when no other one can pay the fee", () => {
    expect(getPlannedUnshieldAmount(records(4_348n, 500_000n))).toBe(480_000n);
    expect(getPlannedUnshieldAmount(records(4_999n, 500_000n))).toBe(480_000n);
    expect(getPlannedUnshieldAmount(records(5_000n, 500_000n))).toBe(500_000n);
    expect(getPlannedUnshieldAmount([{ microcredits: 7_174n, spent: true }, ...records(500_000n)])).toBe(480_000n);
    expect(getPlannedUnshieldAmount(records(20_001n))).toBe(1n);
    expect(getPlannedUnshieldAmount(records(4_348n, 20_000n))).toBe(0n);
  });

  test("announces the main part of a resumed split, even when it is smaller than the fee record", () => {
    expect(getResumedUnshieldAmount(records(10_000n, 480_000n))).toBe(480_000n);
    expect(getResumedUnshieldAmount(records(10_000n, 9_999n))).toBe(9_999n);
    expect(getResumedUnshieldAmount(records(10_000n, 1n))).toBe(1n);
  });
});
