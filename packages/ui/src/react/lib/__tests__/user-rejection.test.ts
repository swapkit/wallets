import { describe, expect, test } from "bun:test";
import { SwapKitError } from "@swapkit/helpers";

import { isUserRejection } from "../user-rejection";

describe("isUserRejection", () => {
  test("detects wallet and SDK rejections", () => {
    expect(isUserRejection({ code: 4001 })).toBe(true);
    expect(isUserRejection(new SwapKitError("core_transaction_user_rejected"))).toBe(true);
    expect(isUserRejection(new Error("wrapped", { cause: new Error("User rejected the request") }))).toBe(true);
    expect(isUserRejection(new Error("Ledger device: Condition of use not satisfied (0x6985)"))).toBe(true);
  });

  test.each([
    ["wallet_connection_rejected_by_user", true],
    ["core_transaction_user_rejected", true],
    ["wallet_trezor_failed_to_sign_transaction", false],
  ] as const)("reads %s inside the errors of the toolboxes", (errorKey, expected) => {
    const signerError = new SwapKitError({ errorKey, info: { error: "Cancelled" } });
    const evmError = new SwapKitError("toolbox_evm_error_sending_transaction", { error: signerError, nonce: 1 });
    const tronError = new SwapKitError("toolbox_tron_token_transfer_failed", { message: signerError.message });

    expect([signerError, evmError, tronError].map(isUserRejection)).toEqual([expected, expected, expected]);
  });

  test("detects a rejected network switch", () => {
    const switchError = (cause: unknown) =>
      Object.assign(new Error("switch failed"), { cause, errorKey: "helpers_failed_to_switch_network" });

    expect(isUserRejection(switchError({ reason: "user rejected action" }))).toBe(true);
    expect(isUserRejection(switchError({ error: { code: 4001 } }))).toBe(true);
    expect(isUserRejection(switchError({ reason: "chain not added" }))).toBe(false);
  });

  test("doesn't treat other failures as a rejection", () => {
    expect(isUserRejection(new Error("insufficient funds for gas"))).toBe(false);
    expect(isUserRejection(null)).toBe(false);
    expect(isUserRejection("User rejected")).toBe(false);
  });

  test("stops on errors that reference each other", () => {
    const error = new Error("loop") as Error & { cause?: unknown };
    error.cause = { error };
    expect(isUserRejection(error)).toBe(false);
  });
});
