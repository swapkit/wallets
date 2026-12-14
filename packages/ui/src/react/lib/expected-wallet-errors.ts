import { isUserRejectedRequest } from "@swapkit/helpers";

type ErrorFields = {
  argument?: unknown;
  code?: unknown;
  error?: unknown;
  errorKey?: unknown;
  info?: unknown;
  name?: unknown;
  value?: unknown;
};

const USER_REJECTED_KEYS = new Set(["core_transaction_user_rejected", "wallet_connection_rejected_by_user"]);
const MISSING_WALLET_KEY = /^wallet_\w+_not_found$/;
const REQUEST_PENDING_CODE = -32002;

function someInCauseChain(error: unknown, check: (error: ErrorFields) => boolean) {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    if (check(current as ErrorFields)) return true;
    current = (current as { cause?: unknown }).cause;
  }

  return false;
}

const hasErrorKey = (error: ErrorFields, matches: (key: string) => boolean) =>
  typeof error.errorKey === "string" && matches(error.errorKey);

function isUserRejected(error: unknown) {
  return someInCauseChain(
    error,
    (current) => isUserRejectedRequest(current) || hasErrorKey(current, (key) => USER_REJECTED_KEYS.has(key)),
  );
}

function isModalClosed(error: unknown) {
  return someInCauseChain(error, (current) => current.name === "ModalClosedError");
}

// A wallet that lists what it injects is installed: it just lacks the requested chains, which is ours to handle
function isInstalledWithoutChains(error: ErrorFields) {
  return Array.isArray((error.info as { injected?: unknown } | undefined)?.injected);
}

export function isWalletMissing(error: unknown) {
  return someInCauseChain(
    error,
    (current) =>
      (hasErrorKey(current, (key) => MISSING_WALLET_KEY.test(key)) && !isInstalledWithoutChains(current)) ||
      (current.code === "INVALID_ARGUMENT" && current.argument === "ethereum" && current.value == null),
  );
}

export function isWalletRequestPending(error: unknown) {
  return someInCauseChain(
    error,
    (current) =>
      current.code === REQUEST_PENDING_CODE ||
      (current.error as ErrorFields | undefined)?.code === REQUEST_PENDING_CODE,
  );
}

// A request already pending stays reported: it exposed the parallel EVM connect bug in Trust Wallet
export function isExpectedWalletError(error: unknown) {
  return isUserRejected(error) || isModalClosed(error) || isWalletMissing(error);
}
