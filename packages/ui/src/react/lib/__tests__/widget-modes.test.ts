import { describe, expect, test } from "bun:test";

import { isExperimentalMode } from "../experimental-modes";
import { isPanelMode, type ResolvedWidgetModes, resolveWidgetModes, WIDGET_MODES } from "../widget-modes";

describe("resolveWidgetModes", () => {
  const cases: Array<{ name: string; modes?: string[]; isDev: boolean; expected: ResolvedWidgetModes }> = [
    { expected: { featureModes: [], panelModes: ["swap"] }, isDev: false, name: "defaults to swap" },
    {
      expected: { featureModes: [], panelModes: ["limit", "swap"] },
      isDev: true,
      modes: ["limit", "swap"],
      name: "keeps list order",
    },
    {
      expected: { featureModes: [], panelModes: ["swap"] },
      isDev: false,
      modes: ["swap", "limit"],
      name: "hides limit outside dev",
    },
    {
      expected: { featureModes: [], panelModes: ["swap", "limit"] },
      isDev: true,
      modes: ["swap", "limit", "bridge", "swap"],
      name: "allows experimental modes in dev and drops unknown values and duplicates",
    },
    {
      expected: { featureModes: [], panelModes: ["swap"] },
      isDev: false,
      modes: ["limit"],
      name: "falls back to swap instead of resolving empty",
    },
    {
      expected: { featureModes: [], panelModes: ["swap"] },
      isDev: false,
      modes: ["swap", "wallet", "limit"],
      name: "ignores wallet and limit outside dev",
    },
    {
      expected: { featureModes: ["wallet"], panelModes: ["swap"] },
      isDev: true,
      modes: ["swap", "wallet"],
      name: "enables wallet in dev without making it a panel",
    },
    {
      expected: { featureModes: ["wallet"], panelModes: ["swap"] },
      isDev: true,
      modes: ["wallet"],
      name: "a wallet-only list still resolves to the default panel",
    },
    {
      expected: { featureModes: [], panelModes: ["swap"] },
      isDev: false,
      modes: ["wallet"],
      name: "a wallet-only list outside dev resolves to the default panel alone",
    },
    {
      expected: { featureModes: ["wallet"], panelModes: ["limit", "swap"] },
      isDev: true,
      modes: ["wallet", "limit", "wallet", "swap"],
      name: "keeps panel order when wallet comes first and drops duplicate wallet",
    },
  ];

  for (const { name, modes, isDev, expected } of cases) {
    test(name, () => {
      expect(resolveWidgetModes({ isDev, modes })).toEqual(expected);
    });
  }
});

describe("mode kinds", () => {
  test("wallet is experimental and never a panel mode", () => {
    expect(isExperimentalMode("wallet")).toBe(true);
    expect(isPanelMode("wallet")).toBe(false);
    expect(WIDGET_MODES.filter(isPanelMode)).toEqual(["swap", "limit"]);
  });
});
