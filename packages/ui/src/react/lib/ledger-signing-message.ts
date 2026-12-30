import { getErrorKey } from "./api-errors";

const LEDGER_ERROR_KEYS = new Set(["wallet_ledger_invalid_params", "wallet_ledger_signing_error"]);

function getInfo(error: unknown) {
  return (error as { info?: { appVersion?: unknown; message?: unknown } } | null)?.info;
}

/** The text the Ledger connector wrote for the user. */
export function getLedgerSigningMessage(error: unknown) {
  const message = getInfo(error)?.message;
  return LEDGER_ERROR_KEYS.has(getErrorKey(error) ?? "") && typeof message === "string" && message
    ? message
    : undefined;
}

export function isOutdatedLedgerAppError(error: unknown) {
  return getErrorKey(error) === "wallet_ledger_signing_error" && typeof getInfo(error)?.appVersion === "string";
}
