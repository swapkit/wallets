import { describe, expect, test } from "bun:test";
import { Chain, SwapKitError, WalletOption } from "@swapkit/helpers";
import { getUnconfirmedSwapMessage } from "../unconfirmed-swap";

const swap = { chain: Chain.Tron, walletType: WalletOption.WALLETCONNECT };

describe("getUnconfirmedSwapMessage", () => {
  test.each([
    new SwapKitError("toolbox_tron_broadcast_failed", { error: "DUP_TRANSACTION_ERROR" }),
    new SwapKitError("toolbox_tron_token_transfer_failed", { message: "toolbox_tron_broadcast_failed" }),
    new Error("Request expired. Please try again."),
  ])("warns before a second payment when the wallet may have sent the swap: %s", (error) => {
    expect(getUnconfirmedSwapMessage({ ...swap, error })).toContain("It may have gone through.");
  });

  test("keeps the usual message for other wallets and for swaps that were surely not sent", () => {
    const error = new SwapKitError("toolbox_tron_broadcast_failed");

    expect(getUnconfirmedSwapMessage({ ...swap, error, walletType: WalletOption.TRONLINK })).toBeUndefined();
    expect(getUnconfirmedSwapMessage({ ...swap, chain: Chain.Ethereum, error })).toBeUndefined();

    for (const notSent of [
      new Error("insufficient funds"),
      new SwapKitError("wallet_walletconnect_connection_not_established"),
      new SwapKitError("wallet_walletconnect_chain_not_supported"),
      new SwapKitError("toolbox_tron_token_transfer_failed", { message: "wallet_walletconnect_chain_not_supported" }),
    ]) {
      expect(getUnconfirmedSwapMessage({ ...swap, error: notSent })).toBeUndefined();
    }
  });
});
