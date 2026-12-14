import { describe, expect, test } from "bun:test";
import { WalletOption } from "@swapkit/helpers";
import type { BalanceDetails } from "../../../../types";

import { getWalletType } from "../wallet-type";

const withWallet = (walletType: unknown) => [{ wallet: { walletType } }] as unknown as BalanceDetails[];

describe("getWalletType", () => {
  test("returns the wallet option of the chain's wallet", () => {
    expect(getWalletType(withWallet(WalletOption.KEYSTORE))).toBe(WalletOption.KEYSTORE);
  });

  test("returns null for a missing or unrecognised wallet type", () => {
    expect(getWalletType(undefined)).toBeNull();
    expect(getWalletType([])).toBeNull();
    expect(getWalletType(withWallet("not-a-wallet"))).toBeNull();
  });
});
