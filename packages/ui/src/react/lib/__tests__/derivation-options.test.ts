import { describe, expect, test } from "bun:test";
import { Chain } from "@swapkit/helpers";
import {
  allowsCustomPath,
  buildKeystoreDerivation,
  type ChainDerivationOptions,
  currentDerivationFor,
  derivationBadgeText,
  derivationOptionsFor,
  describeDerivation,
  keystoreDerivationState,
  standardsFor,
} from "../derivation-presets";

const QUANTUS_STANDARDS: ChainDerivationOptions["standards"] = [
  { id: "default", label: "ML-DSA-87", template: "m/44'/189189'/{index}'/0'/0'" },
  { id: "mlDsa65", label: "ML-DSA-65", template: "m/44'/189189'/{index}'/0'/1'" },
];

describe("the Quantus derivation rule", () => {
  test("offers only its two signature schemes, without a custom path", () => {
    expect(standardsFor(Chain.Quantus)).toEqual(QUANTUS_STANDARDS);
    expect(allowsCustomPath(Chain.Quantus)).toBe(false);
  });

  test("sends the scheme slot hardened and keeps the wallet index on the account slot", () => {
    const settings = {
      accountIndex: 2,
      overrides: { [Chain.Quantus]: { customPath: "", index: 0, standard: "mlDsa65" as const } },
    };
    const derivation = buildKeystoreDerivation([Chain.Quantus], settings);

    expect(derivation).toEqual({ [Chain.Quantus]: [44, 189189, 2, 0, 1] });

    const path = keystoreDerivationState([Chain.Quantus], derivation).derivationPaths[Chain.Quantus] ?? "";
    expect(path).toBe("m/44'/189189'/2'/0'/1'");

    const described = describeDerivation(Chain.Quantus, path);
    expect(described && derivationBadgeText(described)).toBe("ML-DSA-65 #2");
  });

  test("names the default scheme on the badge too", () => {
    expect(describeDerivation(Chain.Quantus, "m/44'/189189'/0'/0'/0'")).toEqual({
      format: null,
      index: null,
      label: "ML-DSA-87",
    });
  });
});

describe("derivationOptionsFor", () => {
  test("gives a UTXO chain its named standards, the index slot and a custom path", () => {
    expect(derivationOptionsFor(Chain.Bitcoin)).toEqual({
      customPath: true,
      slot: "index",
      standards: [
        { id: "default", label: "Native SegWit", template: "m/84'/0'/0'/0/{index}" },
        { id: "legacy", label: "Legacy", template: "m/44'/0'/0'/0/{index}" },
        { id: "segwit", label: "SegWit", template: "m/49'/0'/0'/0/{index}" },
        { id: "taproot", label: "Taproot", template: "m/86'/0'/0'/0/{index}" },
      ],
    });
  });

  test("gives an EVM chain its wallet standards", () => {
    expect(derivationOptionsFor(Chain.Ethereum)?.standards.map(({ label }) => label)).toEqual([
      "MetaMask · BIP44",
      "Legacy",
      "Ledger Live",
    ]);
  });

  test("gives Quantus its schemes and nothing else", () => {
    expect(derivationOptionsFor(Chain.Quantus)).toEqual({
      customPath: false,
      slot: null,
      standards: QUANTUS_STANDARDS,
    });
  });

  test("selects the account slot where wallets live there", () => {
    expect(derivationOptionsFor(Chain.Sui)?.slot).toBe("account");
  });

  test("keeps Pearl on its only taproot path, with just the index to pick", () => {
    expect(derivationOptionsFor(Chain.Pearl)).toEqual({
      customPath: false,
      slot: "index",
      standards: [{ id: "default", label: "Taproot", template: "m/86'/808276'/0'/0/{index}" }],
    });
  });

  test("returns null for a chain that can only serve its default wallet", () => {
    expect(derivationOptionsFor(Chain.Ton)).toBeNull();
  });
});

describe("currentDerivationFor", () => {
  test("reads the standard and index back from a connected path", () => {
    expect(currentDerivationFor(Chain.Bitcoin, "m/49'/0'/0'/0/5")).toEqual({ index: 5, standard: "segwit" });
    expect(currentDerivationFor(Chain.Ethereum, "m/44'/60'/3'/0/0")).toEqual({ index: 3, standard: "ledgerLive" });
    expect(currentDerivationFor(Chain.Bitcoin, "m/84'/0'/0'/0/0")).toEqual({ index: 0, standard: "default" });
  });

  test("calls a path no standard produces custom", () => {
    expect(currentDerivationFor(Chain.Bitcoin, "m/84'/0'/1'/0/0")).toEqual({ index: 0, standard: "custom" });
  });

  test("reads the Quantus scheme and account", () => {
    expect(currentDerivationFor(Chain.Quantus, "m/44'/189189'/4'/0'/1'")).toEqual({ index: 4, standard: "mlDsa65" });
    expect(currentDerivationFor(Chain.Quantus, "m/44'/189189'/0'/0'/0'")).toEqual({ index: 0, standard: "default" });
  });
});
