import { describe, expect, test } from "bun:test";
import { SwapKitError } from "@swapkit/helpers";
import { getSendFailure } from "../../modes/wallet/lib/send-errors";
import { getLedgerSigningMessage } from "../ledger-signing-message";

const message = "Your Ledger can't sign Zcash transactions with a memo.";
const refusal = new SwapKitError({ errorKey: "wallet_ledger_signing_error", info: { message } });

describe("getLedgerSigningMessage", () => {
  test("finds the connector's text, also after the SDK wraps the error", () => {
    expect(getLedgerSigningMessage(refusal)).toBe(message);
    expect(getLedgerSigningMessage(new SwapKitError("core_swap_invalid_params", refusal))).toBe(message);
  });

  test("ignores the technical text of other device errors", () => {
    const error = new SwapKitError({ errorKey: "wallet_ledger_transport_error", info: { message: "UnknownError" } });
    expect(getLedgerSigningMessage(error)).toBeUndefined();
  });

  test("a send the connector refused is reported as not sent", () => {
    expect(getSendFailure(refusal)).toMatchObject({ text: message, title: "Payment not sent" });
  });
});
