import { AssetValue, Chain } from "@swapkit/helpers";
import { getErrorKey } from "../../../lib/api-errors";
import { getErrorMessage } from "../../../lib/error-message";
import { isUserRejection } from "../../../lib/user-rejection";

// The SDK documents these nearNames rules and its 0.00182 NEAR minimum but does not export them.
const NEAR_NAME_LABEL = /^([a-z\d]+[-_])*[a-z\d]+$/;
const NEAR_NAME_MAX_LABEL_LENGTH = 59;
const NEAR_NAME_MIN_INITIAL_BALANCE = "0.00182";
// NEAR holds the registration's 60 Tgas at its worst-case gas price (~0.061 NEAR) upfront and refunds what isn't used.
const NEAR_NAME_REQUIRED_BALANCE = "0.07";

const NAME_RULES = "Use lowercase letters and numbers, separated by single - or _.";
const INSUFFICIENT_PATTERN = /insufficient|not (have )?enough balance|LackBalanceForState|NotEnoughBalance/i;

export function getNearNameInitialBalance() {
  return AssetValue.from({ chain: Chain.Near, value: NEAR_NAME_MIN_INITIAL_BALANCE });
}

export function getNearNameRequiredBalance() {
  return AssetValue.from({ chain: Chain.Near, value: NEAR_NAME_REQUIRED_BALANCE });
}

export function getNearNameInsufficientMessage() {
  return `You need about ${NEAR_NAME_REQUIRED_BALANCE} NEAR available. NEAR holds the maximum network fee upfront and refunds what isn’t used.`;
}

export function isNamedNearAccount(address?: string) {
  return !!address?.endsWith(".near");
}

export function normalizeNearName(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/\.near$/, "");
}

export function getNearNameIssue(label: string) {
  if (!label) return null;
  if (label.length > NEAR_NAME_MAX_LABEL_LENGTH) return `Use at most ${NEAR_NAME_MAX_LABEL_LENGTH} characters.`;
  return NEAR_NAME_LABEL.test(label) ? null : NAME_RULES;
}

export type NearNameFailure =
  | { kind: "cancelled" }
  | { kind: "form"; message: string }
  | { kind: "failed"; title: string; text: string; txHash?: string };

function getErrorInfo(error: unknown) {
  const info = (error as { info?: { reason?: unknown; source?: unknown; txHash?: unknown } } | null)?.info;
  return {
    reason: typeof info?.reason === "string" ? info.reason : undefined,
    source: typeof info?.source === "string" ? info.source : undefined,
    txHash: typeof info?.txHash === "string" && info.txHash ? info.txHash : undefined,
  };
}

export function getNearNameFailure(error: unknown, accountId: string): NearNameFailure {
  if (isUserRejection(error)) return { kind: "cancelled" };

  const errorKey = getErrorKey(error);
  const { reason, source, txHash } = getErrorInfo(error);

  switch (errorKey) {
    case "plugin_near_name_unavailable":
      return { kind: "form", message: `${accountId} is already taken. Try another name.` };
    case "plugin_near_invalid_name":
      return { kind: "form", message: NAME_RULES };
    case "plugin_near_invalid_public_key":
      return {
        kind: "form",
        message:
          source === "wallet"
            ? "Your wallet doesn’t share the public key the new account needs, so it can’t register a name. Try another NEAR wallet."
            : "The public key for the new account isn’t valid.",
      };
    case "plugin_near_invalid_deposit_asset":
    case "plugin_near_deposit_below_minimum":
      return { kind: "form", message: "The initial balance for the new account isn’t valid." };
    case "plugin_near_no_connection":
      return { kind: "form", message: "Connect a NEAR wallet to register a name." };
    case "plugin_near_registration_failed":
      return reason === "not_created"
        ? {
            kind: "failed",
            text: `${accountId} wasn’t created and the NEAR was returned to your wallet. Someone may have registered it first.`,
            title: "Name not created",
            txHash,
          }
        : {
            kind: "failed",
            text: "It may have been created. Check your wallet activity or the explorer before you try again.",
            title: "We couldn’t confirm the name",
            txHash,
          };
  }

  if (errorKey?.includes("insufficient") || INSUFFICIENT_PATTERN.test(getErrorMessage(error))) {
    return { kind: "form", message: getNearNameInsufficientMessage() };
  }

  return { kind: "failed", text: getErrorMessage(error), title: "Name not registered" };
}

export function getNearAccountSwitchError(error: unknown, accountId?: string) {
  if (getErrorKey(error) !== "toolbox_near_account_key_mismatch") return null;

  const { reason } = getErrorInfo(error);
  return reason === "account_not_found"
    ? `${accountId ?? "This account"} doesn’t exist on NEAR. Check the name and try again.`
    : `${accountId ?? "This account"} isn’t controlled by this wallet’s key, so it can’t be used here.`;
}
