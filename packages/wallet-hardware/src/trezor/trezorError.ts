import { type ErrorKeys, SwapKitError } from "@swapkit/helpers";

// A closed window or a lost connection is not here: the device may have signed before it
const DEVICE_REFUSAL_CODES = new Set(["Failure_ActionCancelled", "Failure_PinCancelled"]);

export function createTrezorError(
  errorKey: ErrorKeys,
  { code, message }: { code: string; message: string },
  info: Record<string, unknown>,
) {
  return new SwapKitError({
    errorKey: DEVICE_REFUSAL_CODES.has(code) ? "core_transaction_user_rejected" : errorKey,
    info: { ...info, code, error: message },
  });
}
