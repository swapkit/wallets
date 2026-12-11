import { describe, expect, test } from "bun:test";
import { Chain, UTXOScriptType } from "@swapkit/helpers";
import { derivationOptionsFor } from "../../../../lib/derivation-presets";
import { addressPathScope, currentAddressPathSelection, resolveAddressPathSwitch } from "../address-path";

const custom = (customPath: string, forceScriptType?: UTXOScriptType) => ({
  customPath,
  forceScriptType,
  index: 0,
  standard: "custom" as const,
});

describe("resolveAddressPathSwitch", () => {
  test("builds a standard at the chosen index and marks the connected path as current", () => {
    const current = {};
    const selection = currentAddressPathSelection(Chain.Bitcoin, current);

    expect(resolveAddressPathSwitch(Chain.Bitcoin, selection, current)).toMatchObject({
      isCurrent: true,
      label: "Native SegWit · #0",
      path: "m/84'/0'/0'/0/0",
    });

    expect(resolveAddressPathSwitch(Chain.Bitcoin, { ...selection, index: 3, standard: "taproot" }, current)).toEqual({
      derivationPath: [86, 0, 0, 0, 3],
      isCurrent: false,
      label: "Taproot · #3",
      path: "m/86'/0'/0'/0/3",
      scriptType: undefined,
    });
  });

  test("keeps the connected account on a chain without a selectable slot", () => {
    const current = { path: "m/44'/189189'/2'/0'/0'" };
    const selection = currentAddressPathSelection(Chain.Quantus, current);

    expect(selection).toMatchObject({ index: 2, standard: "default" });
    expect(resolveAddressPathSwitch(Chain.Quantus, { ...selection, index: 0, standard: "mlDsa65" }, current)).toEqual({
      derivationPath: [44, 189189, 2, 0, 1],
      isCurrent: false,
      label: "ML-DSA-65",
      path: "m/44'/189189'/2'/0'/1'",
      scriptType: undefined,
    });
  });

  test("passes a forced encoding only where a custom path offers it, and compares it with the current one", () => {
    const current = { path: "m/44'/0'/0'/0/0" };

    expect(
      resolveAddressPathSwitch(Chain.Bitcoin, custom("m/44'/0'/0'/0/0", UTXOScriptType.P2WPKH), current),
    ).toMatchObject({ isCurrent: false, label: "Custom path", scriptType: UTXOScriptType.P2WPKH });

    expect(resolveAddressPathSwitch(Chain.Bitcoin, custom("m/84'/0'/0'/0/0", UTXOScriptType.P2WPKH), {})).toMatchObject(
      { isCurrent: true, scriptType: undefined },
    );
  });

  test("reads a forced encoding back as the custom path it came from", () => {
    const current = { path: "m/44'/0'/0'/0/0", scriptType: UTXOScriptType.P2WPKH };
    const selection = currentAddressPathSelection(Chain.Bitcoin, current);

    expect(selection).toMatchObject({ customPath: "m/44'/0'/0'/0/0", standard: "custom" });
    expect(resolveAddressPathSwitch(Chain.Bitcoin, selection, current)).toMatchObject({
      isCurrent: true,
      label: "Custom path",
    });
  });

  test("refuses a custom path the chain cannot use", () => {
    expect(resolveAddressPathSwitch(Chain.Bitcoin, custom("m/84'/0'"), {})).toBeNull();
    expect(resolveAddressPathSwitch(Chain.Bitcoin, custom("m/84/0/0/0/0"), {})).toBeNull();
  });

  test("refuses what the given options do not offer", () => {
    const options = { customPath: false, slot: "index" as const, standards: [] };
    const segwit = { ...custom(""), standard: "segwit" as const };

    expect(resolveAddressPathSwitch(Chain.Bitcoin, custom("m/84'/0'/0'/0/1"), {}, options)).toBeNull();
    expect(resolveAddressPathSwitch(Chain.Bitcoin, segwit, {}, options)).toBeNull();
  });
});

describe("addressPathScope", () => {
  test("names only what the chain lets you change", () => {
    const scope = (chain: Chain) => {
      const options = derivationOptionsFor(chain);
      return options ? addressPathScope(options) : null;
    };

    expect(scope(Chain.Bitcoin)).toBe("Standard, index or custom path");
    expect(scope(Chain.Quantus)).toBe("Standard");
  });
});
