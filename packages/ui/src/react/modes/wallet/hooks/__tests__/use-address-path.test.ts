import { describe, expect, test } from "bun:test";
import { Chain, WalletOption } from "@swapkit/helpers";
import { getAddressPath } from "../use-address-path";

const stateFor = (walletType: WalletOption, keystore = false, chain: Chain = Chain.Litecoin) => ({
  allowDerivationSelection: true,
  canSwitchKeystoreDerivation: () => keystore,
  connectedWallets: new Map([[chain, { address: "addr", walletType }]]),
  derivationPaths: {},
  forcedScriptTypes: {},
});

describe("getAddressPath", () => {
  test("lets Ledger and Trezor switch only between the standards the device signs", () => {
    for (const wallet of [WalletOption.LEDGER, WalletOption.TREZOR]) {
      const addressPath = getAddressPath(Chain.Litecoin, stateFor(wallet));

      expect(addressPath?.device).toBe(wallet);
      expect(addressPath?.options.customPath).toBe(false);
      expect(addressPath?.options.standards.map(({ id }) => id)).toEqual(["default", "legacy", "segwit"]);
    }
  });

  test("lets Ledger and Trezor switch the index on chains with a single standard", () => {
    for (const wallet of [WalletOption.LEDGER, WalletOption.TREZOR]) {
      const addressPath = getAddressPath(Chain.Dogecoin, stateFor(wallet, false, Chain.Dogecoin));

      expect(addressPath?.options).toMatchObject({ customPath: false, slot: "index" });
      expect(addressPath?.options.standards.map(({ id }) => id)).toEqual(["default"]);
    }
  });

  test("keeps the full options for keystore and hides the switch for other wallets", () => {
    expect(getAddressPath(Chain.Litecoin, stateFor(WalletOption.KEYSTORE, true))).toMatchObject({
      device: null,
      options: { customPath: true },
    });
    expect(getAddressPath(Chain.Litecoin, stateFor(WalletOption.METAMASK))).toBeNull();
  });
});
