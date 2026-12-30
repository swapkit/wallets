import { describe, expect, test } from "bun:test";
import { Chain, SwapKitError } from "@swapkit/helpers";
import { getLedgerSigningMessage, isLedgerTronDataNotAllowedError, isOutdatedLedgerAppError } from "../ledger-errors";

const ledgerError = (errorKey: "wallet_ledger_signing_error" | "wallet_ledger_transport_error", info: object) =>
  new SwapKitError({ errorKey, info });
const deviceError = (statusWord: string) => ledgerError("wallet_ledger_transport_error", { statusWord });

describe("detecting a Ledger Tron swap blocked by the 'Allow data' setting", () => {
  test("finds the status word after the SDK wraps the device error", () => {
    const wrapped = new SwapKitError("core_swap_invalid_params", { error: deviceError("6a8b") });

    expect(isLedgerTronDataNotAllowedError(wrapped, Chain.Tron)).toBe(true);
  });

  test("ignores the same status word from another chain's app", () => {
    expect(isLedgerTronDataNotAllowedError(deviceError("6a8b"), Chain.Bitcoin)).toBe(false);
  });

  test("ignores other Ledger errors", () => {
    expect(isLedgerTronDataNotAllowedError(deviceError("6a80"), Chain.Tron)).toBe(false);
  });
});

describe("Ledger signing errors", () => {
  test("shows the connector's text, not the technical one of other device errors", () => {
    expect(getLedgerSigningMessage(ledgerError("wallet_ledger_signing_error", { message: "No memo" }))).toBe("No memo");
    expect(getLedgerSigningMessage(ledgerError("wallet_ledger_transport_error", { message: "6a80" }))).toBeUndefined();
  });

  test("tells an outdated app from the errors that must be reported", () => {
    const outdated = { appVersion: "3.9.4", message: "Update it" };
    expect(isOutdatedLedgerAppError(ledgerError("wallet_ledger_signing_error", outdated))).toBe(true);
    expect(isOutdatedLedgerAppError(ledgerError("wallet_ledger_signing_error", { message: "Not requested" }))).toBe(
      false,
    );
  });
});
