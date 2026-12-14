import { describe, expect, test } from "bun:test";
import { SwapKitError } from "@swapkit/helpers";
import { getWalletConnectErrorDescription } from "../wallet-connect-errors";

describe("the description a failed wallet connect shows", () => {
  test("explains a locked TronLink even after the connect flow wraps the error", () => {
    const sdkError = new SwapKitError({ errorKey: "wallet_tronlink_locked", info: { message: "locked" } });
    const wrapped = new Error("Failed to connect TRONLINK", { cause: sdkError });

    expect(getWalletConnectErrorDescription(wrapped)).toContain("TronLink is locked");
  });

  test("asks to finish the request already open in the wallet", () => {
    const pending = Object.assign(new Error("could not coalesce error"), { error: { code: -32002 } });

    expect(getWalletConnectErrorDescription(new Error("Failed to connect", { cause: pending }))).toContain(
      "already has a connection request open",
    );
  });

  test("asks to install any wallet the SDK could not find", () => {
    const missing = new SwapKitError({ errorKey: "wallet_okx_not_found" as never });

    expect(getWalletConnectErrorDescription(missing)).toContain("Wallet extension not found");
  });

  test("explains that the browser blocks Trezor Suite Web", () => {
    const sdkError = new SwapKitError({
      errorKey: "wallet_trezor_failed_to_get_address",
      info: { chain: "BTC", error: "storage-access-denied" },
    });
    const wrapped = new Error("Failed to connect TREZOR", { cause: sdkError });

    expect(getWalletConnectErrorDescription(wrapped)).toContain("Open the Trezor Suite desktop app");
  });

  test("leaves unknown errors to the generic fallback", () => {
    expect(getWalletConnectErrorDescription(new Error("boom"))).toBeUndefined();
  });
});
