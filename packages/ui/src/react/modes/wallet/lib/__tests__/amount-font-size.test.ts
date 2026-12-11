import { describe, expect, test } from "bun:test";

import { AMOUNT_FONT_STEPS, getAmountFontSize } from "../amount-font-size";

describe("getAmountFontSize", () => {
  test("keeps the base size when the text fits", () => {
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 100 })).toBe(56);
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 290 })).toBe(56);
  });

  test("steps down to the largest size that fits", () => {
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 300 })).toBe(48);
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 400 })).toBe(40);
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 560 })).toBe(28);
  });

  test("never goes below the smallest step", () => {
    expect(getAmountFontSize({ availableWidth: 100, naturalWidth: 5000 })).toBe(16);
  });

  test("only returns listed steps and shrinks monotonically", () => {
    let previous = Number.POSITIVE_INFINITY;
    for (let width = 50; width <= 1500; width += 25) {
      const size = getAmountFontSize({ availableWidth: 290, naturalWidth: width });
      expect(AMOUNT_FONT_STEPS).toContain(size);
      expect(size).toBeLessThanOrEqual(previous);
      previous = size;
    }
  });

  test("falls back to the base size before layout is measured", () => {
    expect(getAmountFontSize({ availableWidth: 0, naturalWidth: 300 })).toBe(56);
    expect(getAmountFontSize({ availableWidth: 290, naturalWidth: 0 })).toBe(56);
  });
});
