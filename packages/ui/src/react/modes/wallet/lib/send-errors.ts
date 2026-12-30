import { type Chain, getChainConfig, SwapKitNumber, type WalletOption } from "@swapkit/helpers";
import { getErrorKey } from "../../../lib/api-errors";
import { getErrorMessage } from "../../../lib/error-message";
import { getLedgerSigningMessage, isOutdatedLedgerAppError } from "../../../lib/ledger-signing-message";
import { SenderChangedError } from "../../../lib/sender-change";
import { isUserRejection } from "../../../lib/user-rejection";
import { addSentryBreadcrumb, captureWidgetError } from "../../../sentry";

type SendStep = "form" | "review" | "sign" | "sent" | "cancelled" | "failed";

type SendContext = { chain: Chain; walletType: WalletOption | null };

const PRE_SEND_ERROR_KEYS = new Set([
  "core_transaction_invalid_recipient_address",
  "core_wallet_connection_not_found",
  "wallet_missing_params",
]);

function isPreSendErrorKey(errorKey: string) {
  if (PRE_SEND_ERROR_KEYS.has(errorKey)) return true;
  if (/^toolbox_[a-z0-9]+_invalid_address$/.test(errorKey)) return true;
  return /^wallet_[a-z0-9_]*not_supported$/.test(errorKey) && !errorKey.endsWith("_method_not_supported");
}

export function getErrorInfo(error: unknown) {
  const info = error && typeof error === "object" ? (error as { info?: unknown }).info : undefined;
  return info && typeof info === "object" ? (info as Record<string, unknown>) : {};
}

function formatDustThreshold(error: unknown) {
  const { chain, dustThreshold } = getErrorInfo(error);
  if (typeof chain !== "string" || typeof dustThreshold !== "number" || !Number.isSafeInteger(dustThreshold))
    return null;
  const { baseDecimal, nativeCurrency } = getChainConfig(chain as Chain) as {
    baseDecimal?: number;
    nativeCurrency?: string;
  };
  if (baseDecimal === undefined || !nativeCurrency) return null;
  return `${SwapKitNumber.fromBigInt(BigInt(dustThreshold), baseDecimal).getValue("string")} ${nativeCurrency}`;
}

function getTrustlineFullText(error: unknown) {
  const { available } = getErrorInfo(error);
  const base = "The recipient can’t receive this much of this token";
  return typeof available === "string" && available
    ? `${base}. They can receive up to ${available} more.`
    : `${base}. Try a smaller amount.`;
}

const notSent = (text: string) => ({ header: "Not sent", text, title: "Payment not sent" });

const INSUFFICIENT_PATTERN = /insufficient|not (have )?enough balance|LackBalanceForState|NotEnoughBalance/i;

export function isInsufficientBalanceError(error: unknown) {
  return !!getErrorKey(error)?.includes("insufficient") || INSUFFICIENT_PATTERN.test(getErrorMessage(error));
}

export function getSendFailure(error: unknown) {
  if (error instanceof SenderChangedError) return notSent(error.message);
  const errorKey = getErrorKey(error);
  if (isInsufficientBalanceError(error)) {
    return notSent("There isn’t enough balance to cover the amount and the network fee.");
  }
  const ledgerMessage = getLedgerSigningMessage(error);
  if (ledgerMessage) return notSent(ledgerMessage);
  if (errorKey === "helpers_invalid_memo_type") {
    return notSent("The memo isn’t valid for the memo type you chose. Check both and try again.");
  }
  if (errorKey === "toolbox_ripple_invalid_destination_tag") {
    return notSent(
      "The destination tag isn’t valid. Use a number from 0 to 4294967295, or the tag already included in the address.",
    );
  }
  if (errorKey === "toolbox_utxo_output_below_dust") {
    const minimum = formatDustThreshold(error);
    return notSent(
      minimum
        ? `The amount is below the minimum this network accepts (${minimum}). Send a larger amount.`
        : "The amount is below the minimum this network accepts. Send a larger amount.",
    );
  }
  if (errorKey === "toolbox_utxo_amount_above_safe_integer") {
    return notSent("The amount is too large to send in one payment. Try a smaller amount.");
  }
  if (errorKey === "toolbox_stellar_recipient_no_trustline") {
    return notSent(
      "The recipient can’t receive this token yet. Their Stellar account must exist and have a trustline for it.",
    );
  }
  if (errorKey === "toolbox_stellar_recipient_trustline_not_authorized") {
    return notSent("The token issuer hasn’t authorized the recipient to hold this token yet.");
  }
  if (errorKey === "toolbox_stellar_recipient_trustline_full") {
    return notSent(getTrustlineFullText(error));
  }
  if (isUserRejection(error) || (errorKey && isPreSendErrorKey(errorKey))) {
    return notSent("Something went wrong while sending.");
  }
  return {
    header: "Not confirmed",
    text: "It may have gone through. Check your wallet activity or the explorer before you try again.",
    title: "We couldn’t confirm the payment",
  };
}

function describeContext(cause: unknown) {
  if (!cause || typeof cause !== "object" || cause instanceof Error) return null;
  try {
    return JSON.stringify(cause);
  } catch {
    return null;
  }
}

function describeError(error: unknown) {
  if (!(error instanceof Error)) return getErrorMessage(error);
  const context = describeContext(error.cause);
  return context ? `${error.message}: ${context}` : getErrorMessage(error);
}

export function getSendErrorDetail(error: unknown) {
  const detail = describeError(error);
  const errorKey = getErrorKey(error);
  return errorKey && !detail.includes(errorKey) ? `${errorKey}: ${detail}` : detail;
}

function getSendTags({ chain, walletType }: SendContext) {
  return { chain, walletType: walletType ?? "unknown" };
}

export function addSendBreadcrumb(step: SendStep, context: SendContext) {
  addSentryBreadcrumb(`Send stage: ${step}`, "transaction", { ...getSendTags(context), step });
}

export function reportSendError(error: unknown, context: SendContext) {
  if (isUserRejection(error)) {
    addSendBreadcrumb("cancelled", context);
    return "cancelled" as const;
  }

  const errorKey = getErrorKey(error) ?? "unknown";
  addSendBreadcrumb("failed", context);
  if (isOutdatedLedgerAppError(error)) return "failed" as const;

  captureWidgetError(new Error(`Send failed: ${errorKey}`), {
    category: "transaction",
    tags: { ...getSendTags(context), errorKey, stage: "send_sign" },
  });
  return "failed" as const;
}
