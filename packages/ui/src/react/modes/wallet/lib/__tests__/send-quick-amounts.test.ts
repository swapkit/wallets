import { describe, expect, test } from "bun:test";
import { AssetValue, Chain } from "@swapkit/helpers";

import {
  getPercentAmount,
  getQuickAmount,
  getQuickAmountField,
  getQuickAmountOptions,
  getSelectedQuickAmount,
} from "../send-quick-amounts";

const eth = (value: string) => AssetValue.from({ chain: Chain.Ethereum, value });
const atom = (value: string) => AssetValue.from({ chain: Chain.Cosmos, value });
// Explicit decimals: other test files register BTC.BTC as an 18-decimal static asset.
const btc = (value: string) => new AssetValue({ chain: Chain.Bitcoin, decimal: 8, symbol: "BTC", value });

describe("getPercentAmount", () => {
  test("splits a plain balance", () => {
    expect(getPercentAmount(eth("1"), 25)).toBe("0.25");
    expect(getPercentAmount(eth("1"), 50)).toBe("0.5");
    expect(getPercentAmount(atom("10"), 50)).toBe("5");
  });

  test("keeps every one of 18 decimals without float rounding", () => {
    expect(getPercentAmount(eth("123456789.123456789012345678"), 50)).toBe("61728394.561728394506172839");
    expect(getPercentAmount(eth("0.1"), 25)).toBe("0.025");
  });

  test("truncates to the asset's decimals instead of rounding up", () => {
    expect(getPercentAmount(atom("0.000007"), 25)).toBe("0.000001");
    expect(getPercentAmount(atom("0.000003"), 50)).toBe("0.000001");
    expect(getPercentAmount(btc("0.00000003"), 50)).toBe("0.00000001");
  });

  test("returns null when the share is below one base unit", () => {
    expect(getPercentAmount(eth("0.000000000000000003"), 25)).toBeNull();
    expect(getPercentAmount(eth("0.000000000000000001"), 50)).toBeNull();
    expect(getPercentAmount(eth("0"), 50)).toBeNull();
  });

  test("handles 18-decimal dust that still divides", () => {
    expect(getPercentAmount(eth("0.000000000000000008"), 25)).toBe("0.000000000000000002");
  });
});

describe("getSelectedQuickAmount", () => {
  const balance = eth("1");

  test("selects the percent chip matching the typed amount, ignoring formatting", () => {
    expect(getSelectedQuickAmount({ amountInput: "0.25", balance })).toBe(25);
    expect(getSelectedQuickAmount({ amountInput: "0.2500", balance })).toBe(25);
    expect(getSelectedQuickAmount({ amountInput: ".5", balance })).toBe(50);
  });

  test("deselects for any other amount", () => {
    expect(getSelectedQuickAmount({ amountInput: "0.26", balance })).toBeNull();
    expect(getSelectedQuickAmount({ amountInput: "", balance })).toBeNull();
    expect(getSelectedQuickAmount({ amountInput: "0", balance })).toBeNull();
  });

  test("selects Max only while it was picked and the field still holds the full balance", () => {
    expect(getSelectedQuickAmount({ amountInput: "1", balance, isMaxSelected: true })).toBe("max");
    expect(getSelectedQuickAmount({ amountInput: "1", balance })).toBeNull();
    expect(getSelectedQuickAmount({ amountInput: "1", balance: eth("1.5"), isMaxSelected: true })).toBeNull();
    expect(getSelectedQuickAmount({ amountInput: "0.5", balance, isMaxSelected: true })).toBe(50);
  });

  test("matches a truncated share of an odd balance", () => {
    const odd = atom("0.000003");
    expect(getSelectedQuickAmount({ amountInput: "0.000001", balance: odd })).toBe(50);
  });
});

describe("getQuickAmountOptions", () => {
  test("offers 25% and 50%", () => {
    expect(getQuickAmountOptions({ balance: eth("1") })).toEqual([
      { disabled: false, key: 25, label: "25%" },
      { disabled: false, key: 50, label: "50%" },
    ]);
  });

  test("appends Max when the wallet can send the whole balance", () => {
    expect(getQuickAmountOptions({ balance: eth("1"), hasMax: true }).at(-1)).toEqual({
      disabled: false,
      key: "max",
      label: "Max",
    });
    expect(getQuickAmountOptions({ balance: eth("0"), hasMax: true }).at(-1)?.disabled).toBe(true);
  });

  test("disables chips that would produce zero", () => {
    const options = getQuickAmountOptions({ balance: eth("0.000000000000000001") });
    expect(options.map(({ disabled }) => disabled)).toEqual([true, true]);
    expect(getQuickAmountOptions({ balance: eth("0") }).every(({ disabled }) => disabled)).toBe(true);
  });
});

describe("getQuickAmount", () => {
  test("fills the full balance for Max without float rounding", () => {
    expect(getQuickAmount(eth("123456789.123456789012345678"), "max")).toBe("123456789.123456789012345678");
    expect(getQuickAmount(btc("0.00000001"), "max")).toBe("0.00000001");
    expect(getQuickAmount(eth("1"), 25)).toBe("0.25");
  });
});

describe("getQuickAmountField", () => {
  const nearBalance = "0.394701436685206067402211";

  test("shows a quick amount shortened, rounded down, and keeps the exact value for the tooltip", () => {
    expect(getQuickAmountField(nearBalance, "max")).toEqual({ display: "0.394701", full: nearBalance });
    expect(getQuickAmountField("0.0000019999999", 25)).toEqual({ display: "0.00000199999", full: "0.0000019999999" });
  });

  test("shows a typed amount as typed", () => {
    expect(getQuickAmountField(nearBalance, null)).toEqual({ display: nearBalance, full: undefined });
  });

  test("needs no tooltip when nothing was cut", () => {
    expect(getQuickAmountField("1.5", "max")).toEqual({ display: "1.5", full: undefined });
  });
});
