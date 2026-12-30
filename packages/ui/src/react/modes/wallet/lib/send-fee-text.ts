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

type SendFee = {
  fee: AssetValue | null | undefined;
  isApproximate: boolean;
  isEstimating: boolean;
  usd: string | null;
};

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

function missingFeeText(fee: SendFee["fee"]) {
  if (isFreeFee(fee)) return SEND_FEE_FREE_TEXT;
  return fee === undefined ? SEND_FEE_MISSING_TEXT : SEND_FEE_UNKNOWN_TEXT;
}

export function getKnownSendFeeText({ fee, isApproximate, isEstimating, usd }: SendFee) {
  return !isEstimating && isKnownFee(fee) ? markApproximate(knownFeeText(fee, usd), isApproximate) : null;
}

export function getSendFeeStatusText(sendFee: SendFee) {
  if (sendFee.isEstimating) return SEND_FEE_ESTIMATING_TEXT;
  return getKnownSendFeeText(sendFee) ?? missingFeeText(sendFee.fee);
}

export function getSendFeeTokenText(fee: SendFee["fee"], isApproximate: boolean) {
  return isKnownFee(fee) ? markApproximate(formatSendAmount(fee), isApproximate) : missingFeeText(fee);
}

export function getSendFeeNote({ fee, isApproximate, isEstimating }: Omit<SendFee, "usd">) {
  return !isEstimating && isKnownFee(fee) && isApproximate ? WALLET_SETS_FEE_TEXT : undefined;
}

export function getSendFeeDetail({ priority, ...sendFee }: SendFee & { priority?: string }) {
  const known = isKnownFee(sendFee.fee) ? [sendFee.usd, getSendFeeNote(sendFee)] : [];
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
