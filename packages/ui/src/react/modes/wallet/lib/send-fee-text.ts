import { type AssetValue, Chain } from "@swapkit/helpers";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";

const SEND_AMOUNT_SIGNIFICANT = 8;

const SEND_FEE_ESTIMATING_TEXT = "Estimating…";
const SEND_FEE_UNKNOWN_TEXT = "Calculated when sending";
const SEND_FEE_MISSING_TEXT = "—";
const SEND_FEE_FREE_TEXT = "Free";
const WALLET_SETS_FEE_TEXT = "Your wallet sets the final fee";

// Chains whose estimator returns a real zero: Tron when free bandwidth covers the transfer, Hyperliquid always.
const FREE_FEE_CHAINS: ReadonlySet<Chain> = new Set([Chain.Tron, Chain.Hype]);

export function formatSendAmount(value: AssetValue) {
  return formatTokenAmountWithTicker(value, SEND_AMOUNT_SIGNIFICANT);
}

export function markApproximate(text: string, isApproximate: boolean) {
  return isApproximate ? `≈ ${text}` : text;
}

function isKnownFee(fee: AssetValue | null | undefined): fee is AssetValue {
  return !!fee?.gt(0);
}

function isFreeFee(fee: AssetValue | null | undefined) {
  return !!fee && FREE_FEE_CHAINS.has(fee.chain) && fee.eqValue(0);
}

function knownFeeText(fee: AssetValue, usd: string | null) {
  return usd ?? formatSendAmount(fee);
}

function unknownFeeText(fee: AssetValue | null | undefined) {
  return fee === undefined ? SEND_FEE_MISSING_TEXT : SEND_FEE_UNKNOWN_TEXT;
}

function feeText(fee: AssetValue | null | undefined, known: (fee: AssetValue) => string) {
  if (isKnownFee(fee)) return known(fee);
  return isFreeFee(fee) ? SEND_FEE_FREE_TEXT : unknownFeeText(fee);
}

export function getKnownSendFeeText(
  fee: AssetValue | null | undefined,
  usd: string | null,
  isEstimating: boolean,
  isApproximate = false,
) {
  return !isEstimating && isKnownFee(fee) ? markApproximate(knownFeeText(fee, usd), isApproximate) : null;
}

export function getSendFeeStatusText(
  fee: AssetValue | null | undefined,
  usd: string | null,
  isEstimating: boolean,
  isApproximate = false,
) {
  if (isEstimating) return SEND_FEE_ESTIMATING_TEXT;
  return feeText(fee, (known) => markApproximate(knownFeeText(known, usd), isApproximate));
}

export function getSendFeeTokenText(fee: AssetValue | null | undefined, isApproximate = false) {
  return feeText(fee, (known) => markApproximate(formatSendAmount(known), isApproximate));
}

export function getSendFeeNote(knownFee: string | null, isApproximate: boolean) {
  return knownFee && isApproximate ? WALLET_SETS_FEE_TEXT : undefined;
}

export function getSendFeeDetail({
  fee,
  isApproximate,
  priority,
  usd,
}: {
  fee: AssetValue | null | undefined;
  isApproximate: boolean;
  priority?: string;
  usd: string | null;
}) {
  const known = isKnownFee(fee) ? [usd, isApproximate && WALLET_SETS_FEE_TEXT] : [];
  return [priority, ...known].filter(Boolean).join(" · ") || undefined;
}

export function withFeePriority(priority: string | undefined, text: string) {
  return priority ? `${priority} · ${text}` : text;
}

export function getUnestimatedFeeWarning({
  amount,
  balance,
  fee,
  gasTicker,
  isEstimating,
}: {
  amount: AssetValue | null;
  balance: AssetValue | null;
  fee: AssetValue | null | undefined;
  gasTicker: string;
  isEstimating: boolean;
}) {
  if (isEstimating || fee === undefined || isKnownFee(fee) || isFreeFee(fee)) return null;
  if (!balance || balance.isGasAsset || !amount?.gt(0)) return null;
  return `We couldn’t estimate the network fee. Make sure you have enough ${gasTicker} to pay it.`;
}
