import { isWalletMissing, isWalletRequestPending } from "./expected-wallet-errors";

const WALLET_CONNECT_ERROR_DESCRIPTIONS: Readonly<Record<string, string>> = {
  core_transaction_user_rejected: "The connection was rejected in your wallet.",
  wallet_connection_rejected_by_user: "The connection was rejected in your wallet.",
  wallet_evm_extensions_not_found: "Wallet extension not found. Install it or enable it for this site and try again.",
  wallet_ledger_wallet_provider_no_accounts:
    "No account selected. Approve the connection on your Ledger and pick an account.",
  wallet_ledger_wallet_provider_not_announced: "This browser can't talk to Ledger",
  wallet_ledger_wallet_provider_unsupported_platform: "Ledger Wallet is only available in a browser.",
  wallet_provider_not_found: "Wallet extension not found. Install it or enable it for this site and try again.",
  wallet_tronlink_locked: "TronLink is locked. Open the extension, unlock it and try again.",
  wallet_tronlink_request_accounts_failed:
    "TronLink did not grant access. Unlock the extension and approve the connection for this site.",
};

// Trezor Connect 10 reports why it could not open Trezor Suite Web as the error text
const TREZOR_SUITE_WEB_ERROR_DESCRIPTIONS: Readonly<Record<string, string>> = {
  "handshake-timeout": "Trezor Suite Web did not respond. Open the Trezor Suite desktop app and try again.",
  "popup-blocked": "Your browser blocked the Trezor Suite window. Allow pop-ups for this site and try again.",
  "storage-access-denied":
    "Your browser blocks Trezor Suite Web on this site. Open the Trezor Suite desktop app and try again.",
};

function getTrezorSuiteWebDescription(error: object): string | undefined {
  const reason = (error as { info?: { error?: unknown } }).info?.error;
  return typeof reason === "string" && Object.hasOwn(TREZOR_SUITE_WEB_ERROR_DESCRIPTIONS, reason)
    ? TREZOR_SUITE_WEB_ERROR_DESCRIPTIONS[reason]
    : undefined;
}

function getErrorKey(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const key = (error as { errorKey?: unknown }).errorKey;
  return typeof key === "string" ? key : undefined;
}

type ErrorDescriber = (error: object, key: string | undefined) => string | undefined;

// Walks the cause chain so the SDK error survives the wrapping done in the connect flow.
function describeFromCauseChain(error: unknown, describe: ErrorDescriber): string | undefined {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const description = describe(current, getErrorKey(current));
    if (description) return description;
    current = (current as { cause?: unknown }).cause;
  }

  return undefined;
}

const describeTrezorSuiteWebError: ErrorDescriber = (error, key) =>
  key?.startsWith("wallet_trezor_") ? getTrezorSuiteWebDescription(error) : undefined;

export function getTrezorSuiteWebErrorDescription(error: unknown): string | undefined {
  return describeFromCauseChain(error, describeTrezorSuiteWebError);
}

export function getWalletConnectErrorDescription(error: unknown): string | undefined {
  const description = describeFromCauseChain(error, (current, key) =>
    key && key in WALLET_CONNECT_ERROR_DESCRIPTIONS
      ? WALLET_CONNECT_ERROR_DESCRIPTIONS[key]
      : describeTrezorSuiteWebError(current, key),
  );
  if (description) return description;

  if (isWalletRequestPending(error)) {
    return "Your wallet already has a connection request open. Open the wallet to approve or reject it, then try again.";
  }
  if (isWalletMissing(error)) return WALLET_CONNECT_ERROR_DESCRIPTIONS.wallet_provider_not_found;

  return undefined;
}
