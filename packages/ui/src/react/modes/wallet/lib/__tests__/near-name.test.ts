import { describe, expect, test } from "bun:test";
import { SwapKitError } from "@swapkit/helpers";
import { getNearAccountSwitchError, getNearNameFailure, getNearNameIssue, normalizeNearName } from "../near-name";

const ACCOUNT = "alice.near";

describe("near name input", () => {
  test("normalizes to the label the SDK registers", () => {
    expect(normalizeNearName("  Alice.NEAR ")).toBe("alice");
  });

  test("follows the SDK's NEAR account ID rules", () => {
    expect(getNearNameIssue("")).toBeNull();
    expect(getNearNameIssue("a")).toBeNull();
    expect(getNearNameIssue("my_name-1")).toBeNull();
    expect(getNearNameIssue("a".repeat(59))).toBeNull();
    expect(getNearNameIssue("a".repeat(60))).not.toBeNull();
    expect(getNearNameIssue("bad--name")).not.toBeNull();
    expect(getNearNameIssue("-name")).not.toBeNull();
    expect(getNearNameIssue("sub.name")).not.toBeNull();
  });
});

describe("getNearNameFailure", () => {
  test("keeps errors raised before signing on the form", () => {
    const taken = new SwapKitError({ errorKey: "plugin_near_name_unavailable", info: { accountId: ACCOUNT } });
    expect(getNearNameFailure(taken, ACCOUNT)).toEqual({
      kind: "form",
      message: "alice.near is already taken. Try another name.",
    });

    for (const errorKey of ["plugin_near_invalid_public_key", "wallet_walletconnect_method_not_supported"] as const) {
      expect(getNearNameFailure(new SwapKitError(errorKey), ACCOUNT)).toEqual({
        kind: "form",
        message: expect.stringContaining("Try another NEAR wallet"),
      });
    }
  });

  test("tells a refunded registration apart from an unconfirmed one and keeps the hash", () => {
    const failed = (reason: string) =>
      new SwapKitError({
        errorKey: "plugin_near_registration_failed",
        info: { accountId: ACCOUNT, reason, txHash: "hash" },
      });

    expect(getNearNameFailure(failed("not_created"), ACCOUNT)).toMatchObject({
      kind: "failed",
      title: "Name not created",
      txHash: "hash",
    });
    expect(getNearNameFailure(failed("unconfirmed"), ACCOUNT)).toMatchObject({
      kind: "failed",
      title: "We couldn’t confirm the name",
      txHash: "hash",
    });
  });

  test("treats a wallet rejection as cancelled and never says that an unknown error registered nothing", () => {
    expect(getNearNameFailure(new Error("User rejected the request"), ACCOUNT)).toEqual({ kind: "cancelled" });
    expect(getNearNameFailure(new Error("Transaction timed out"), ACCOUNT)).toMatchObject({
      kind: "failed",
      title: "We couldn’t confirm the name",
    });
  });
});

describe("NEAR balance and account errors", () => {
  test("keeps NEAR's not-enough-balance error on the form with the amount needed", () => {
    const error = new Error("Sender abc does not have enough balance 0.0093 for operation costing 0.0627");
    expect(getNearNameFailure(error, ACCOUNT)).toEqual({
      kind: "form",
      message: expect.stringContaining("You need about 0.07 NEAR available"),
    });
  });

  test("explains why a name can't be used in this wallet", () => {
    const mismatch = (reason: string) =>
      new SwapKitError({ errorKey: "toolbox_near_account_key_mismatch", info: { accountId: ACCOUNT, reason } });

    expect(getNearAccountSwitchError(mismatch("account_not_found"), ACCOUNT)).toStartWith(`${ACCOUNT} doesn’t exist`);
    expect(getNearAccountSwitchError(mismatch("key_not_on_account"), ACCOUNT)).toStartWith(
      `${ACCOUNT} isn’t controlled`,
    );
    expect(getNearAccountSwitchError(new Error("bad password"), ACCOUNT)).toBeNull();
  });
});
