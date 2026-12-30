import { isUserRejectedRequest } from "@swapkit/helpers";
import { getErrorKey } from "./api-errors";

const NETWORK_SWITCH_ERROR_KEY = "helpers_failed_to_switch_network";
// Errors start with their key, also when a toolbox only keeps their text
const USER_REJECTED_KEY_PATTERN = /^(core_transaction_user_rejected|wallet_connection_rejected_by_user)\b/;
const REJECTION_PATTERN = /user (rejected|denied|cancel)|rejected by (the )?user|denied by (the )?user|0x6985/i;

function isNetworkSwitchRejection(error: unknown) {
  if (getErrorKey(error) !== NETWORK_SWITCH_ERROR_KEY) return false;
  const cause = (error as { cause?: { error?: unknown; reason?: unknown } }).cause;
  return (
    (typeof cause?.reason === "string" && cause.reason.startsWith("user rejected")) ||
    isUserRejectedRequest(cause?.error)
  );
}

function hasUserRejection(error: unknown, seen: Set<unknown>): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) return false;
  seen.add(error);
  if (isUserRejectedRequest(error) || isNetworkSwitchRejection(error)) return true;
  if (USER_REJECTED_KEY_PATTERN.test(getErrorKey(error) ?? "")) return true;

  const { message, cause, error: nested } = error as { message?: unknown; cause?: unknown; error?: unknown };
  if (typeof message === "string" && (USER_REJECTED_KEY_PATTERN.test(message) || REJECTION_PATTERN.test(message))) {
    return true;
  }

  return hasUserRejection(cause, seen) || hasUserRejection(nested, seen);
}

export function isUserRejection(error: unknown): boolean {
  return hasUserRejection(error, new Set());
}
