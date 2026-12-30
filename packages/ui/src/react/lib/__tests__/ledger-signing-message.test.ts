import { describe, expect, test } from "bun:test";
import { SwapKitError } from "@swapkit/helpers";
import { getLedgerSigningMessage, isOutdatedLedgerAppError } from "../ledger-signing-message";

const ledgerError = (errorKey: "wallet_ledger_signing_error" | "wallet_ledger_transport_error", info: object) =>
  new SwapKitError({ errorKey, info });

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
