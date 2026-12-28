import { isUserRejectedRequest } from "@swapkit/helpers";
import { getErrorKey } from "./api-errors";

const NETWORK_SWITCH_ERROR_KEY = "helpers_failed_to_switch_network";
const USER_REJECTED_ERROR_KEY = "core_transaction_user_rejected";
const REJECTION_PATTERN = /user (rejected|denied|cancel)|rejected by (the )?user|denied by (the )?user|0x6985\b/i;

function isNetworkSwitchRejection(error: unknown) {
  if (getErrorKey(error) !== NETWORK_SWITCH_ERROR_KEY) return false;
  const cause = (error as { cause?: { error?: unknown; reason?: unknown } }).cause;
  return (
    (typeof cause?.reason === "string" && cause.reason.startsWith("user rejected")) ||
    isUserRejectedRequest(cause?.error)
  );
}

export function isUserRejection(error: unknown): boolean {
  if (isUserRejectedRequest(error) || isNetworkSwitchRejection(error)) return true;
  if (!error || typeof error !== "object") return false;
  if (getErrorKey(error) === USER_REJECTED_ERROR_KEY) return true;

  const { message, cause } = error as { message?: unknown; cause?: unknown };
  if (typeof message === "string" && REJECTION_PATTERN.test(message)) return true;

  return cause !== undefined && cause !== error && isUserRejection(cause);
}
