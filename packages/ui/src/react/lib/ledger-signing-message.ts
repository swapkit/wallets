const LEDGER_ERROR_KEYS: ReadonlySet<unknown> = new Set([
  "wallet_ledger_invalid_params",
  "wallet_ledger_signing_error",
]);

type LedgerErrorLike = { cause?: unknown; errorKey?: unknown; info?: { message?: unknown } };

/** The text the Ledger connector wrote for the user, also when the SDK wrapped the error. */
export function getLedgerSigningMessage(error: unknown) {
  const seen = new Set<unknown>();
  let current = error;

  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const { cause, errorKey, info }: LedgerErrorLike = current;
    if (LEDGER_ERROR_KEYS.has(errorKey) && typeof info?.message === "string" && info.message) return info.message;
    current = cause;
  }

  return undefined;
}
