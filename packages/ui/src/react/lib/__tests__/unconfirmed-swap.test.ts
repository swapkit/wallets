import { describe, expect, test } from "bun:test";
import { Chain, SwapKitError, WalletOption } from "@swapkit/helpers";
import { getUnconfirmedSwapMessage } from "../unconfirmed-swap";

const swap = { chain: Chain.Tron, walletType: WalletOption.WALLETCONNECT };

describe("getUnconfirmedSwapMessage", () => {
  test.each([
    new SwapKitError("toolbox_tron_broadcast_failed", { error: "DUP_TRANSACTION_ERROR" }),
    new Error("Request expired. Please try again."),
  ])("warns before a second payment when the wallet may have sent the swap: %s", (error) => {
    expect(getUnconfirmedSwapMessage({ ...swap, error })).toContain("It may have gone through.");
  });

  test("keeps the usual message for other wallets and for swaps that were surely not sent", () => {
    const error = new SwapKitError("toolbox_tron_broadcast_failed");

    expect(getUnconfirmedSwapMessage({ ...swap, error, walletType: WalletOption.TRONLINK })).toBeUndefined();
    expect(getUnconfirmedSwapMessage({ ...swap, error: new Error("insufficient funds") })).toBeUndefined();
  });
});
