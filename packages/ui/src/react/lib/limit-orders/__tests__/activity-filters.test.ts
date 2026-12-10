import { describe, expect, test } from "bun:test";

import { matchesTransactionStatus, resolveActivityStatuses, resolveActivityTypes } from "../activity-filters";

describe("activity filters", () => {
  test("an empty selection means everything, never PENDING", () => {
    expect(resolveActivityStatuses([])).toEqual([
      "SUBMITTED",
      "OPEN",
      "PARTIAL",
      "FILLED",
      "CANCELLED",
      "EXPIRED",
      "FAILED",
    ]);
    expect(resolveActivityTypes([])).toEqual(["limit", "swap", "approval"]);
  });

  test("selections keep only known values, in the order the options are listed", () => {
    expect(resolveActivityStatuses(["FAILED", "OPEN"])).toEqual(["OPEN", "FAILED"]);
    expect(resolveActivityTypes(["approval", "limit"])).toEqual(["limit", "approval"]);
  });

  test.each([
    ["pending", ["OPEN"], true],
    ["pending", ["FILLED", "CANCELLED"], false],
    ["completed", ["FILLED"], true],
    ["failed", ["FAILED"], true],
    ["failed", ["CANCELLED", "EXPIRED"], false],
  ] as const)("a local %s swap matches %p: %p", (status, statuses, expected) => {
    expect(matchesTransactionStatus(status, statuses)).toBe(expected);
  });
});
