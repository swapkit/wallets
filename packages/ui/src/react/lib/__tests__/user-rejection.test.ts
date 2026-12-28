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

  test("detects a rejected network switch", () => {
    const switchError = (cause: unknown) =>
      Object.assign(new Error("switch failed"), { cause, errorKey: "helpers_failed_to_switch_network" });

    expect(isUserRejection(switchError({ reason: "user rejected action" }))).toBe(true);
    expect(isUserRejection(switchError({ error: { code: 4001 } }))).toBe(true);
    expect(isUserRejection(switchError({ reason: "chain not added" }))).toBe(false);
  });

  test("doesn't treat other failures as a rejection", () => {
    expect(isUserRejection(new Error("insufficient funds for gas"))).toBe(false);
    expect(isUserRejection(new Error('to: "0x6985884C4392D348587B19cb9eAAf157F13271cd"'))).toBe(false);
    expect(isUserRejection(null)).toBe(false);
    expect(isUserRejection("User rejected")).toBe(false);
  });

  test("stops on a self-referencing cause", () => {
    const error = new Error("loop") as Error & { cause?: unknown };
    error.cause = error;
    expect(isUserRejection(error)).toBe(false);
  });
});
