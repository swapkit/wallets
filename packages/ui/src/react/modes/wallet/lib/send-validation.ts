import { type AssetValue, Chain } from "@swapkit/helpers";
import { getRippleDestinationTagIssue, type RippleDestinationTagIssue } from "@swapkit/toolboxes/ripple";
import { getStellarMemoIssue, type StellarMemoIssue } from "@swapkit/toolboxes/stellar";
import type { StellarMemoType } from "./stellar-memo";

const TRANSFER_UNSUPPORTED_CHAINS: ReadonlySet<Chain> = new Set([Chain.Pearl, Chain.Radix, Chain.Spark]);

export function canSendOnChain(chain: Chain) {
  return !TRANSFER_UNSUPPORTED_CHAINS.has(chain);
}

const MEMO_CHAINS: ReadonlySet<Chain> = new Set([
  Chain.Cosmos,
  Chain.Kujira,
  Chain.Maya,
  Chain.Noble,
  Chain.Stellar,
  Chain.THORChain,
  Chain.Ton,
]);

export function supportsSendMemo(chain: Chain) {
  return MEMO_CHAINS.has(chain);
}

export function readSendFields({
  chain,
  destinationTagInput,
  memo,
  memoType,
  recipient,
}: {
  chain: Chain;
  destinationTagInput: string;
  memo: string;
  memoType?: StellarMemoType;
  recipient: string;
}) {
  const hasDestinationTag = chain === Chain.Ripple;
  const tagInput = hasDestinationTag ? destinationTagInput.trim() : "";
  const destinationTagIssue = tagInput ? getRippleDestinationTagIssue({ destinationTag: tagInput, recipient }) : null;
  const hasMemoField = supportsSendMemo(chain);
  const trimmedMemo = hasMemoField ? memo.trim() : "";
  const sentMemoType = trimmedMemo ? memoType : undefined;

  return {
    // Only a tag the SDK has checked as text becomes a number, so "1e3" is never sent as 1000.
    destinationTag: tagInput && !destinationTagIssue ? Number(tagInput) : undefined,
    destinationTagIssue,
    hasDestinationTag,
    hasMemoField,
    memo: trimmedMemo,
    memoIssue: sentMemoType ? getStellarMemoIssue({ memo: trimmedMemo, memoType: sentMemoType }) : null,
    memoType: sentMemoType,
  };
}

export type SendBlocker =
  | { kind: "assetUnavailable" }
  | { kind: "noAmount" }
  | { kind: "noAddress" }
  | { kind: "checkingAddress" }
  | { kind: "estimatingFee" }
  | { kind: "invalidAddress" }
  | { kind: "invalidDestinationTag" }
  | { kind: "invalidMemo" }
  | { kind: "insufficientBalance" }
  | { kind: "insufficientFee" };

function hasFeeRoom({
  amount,
  balance,
  fee,
  gasBalance,
  isSweep,
}: {
  amount: AssetValue;
  balance: AssetValue;
  fee: AssetValue;
  gasBalance: AssetValue | null;
  isSweep: boolean;
}) {
  if (!balance.isGasAsset) return !!gasBalance?.gte(fee);
  // A gas sweep pays the fee out of the amount, so it only needs something left over.
  return isSweep ? amount.gt(fee) : amount.add(fee).lte(balance);
}

export function getSendBlocker({
  amount,
  balance,
  fee,
  gasBalance,
  isAddressValid,
  destinationTagIssue = null,
  isEstimatingFee = false,
  isSweep = false,
  memoIssue = null,
  recipient,
}: {
  amount: AssetValue | null;
  balance: AssetValue | null;
  fee: AssetValue | null;
  gasBalance: AssetValue | null;
  isAddressValid: boolean | null;
  destinationTagIssue?: RippleDestinationTagIssue | null;
  isEstimatingFee?: boolean;
  isSweep?: boolean;
  memoIssue?: StellarMemoIssue | null;
  recipient: string;
}): SendBlocker | null {
  if (!balance) return { kind: "assetUnavailable" };
  if (recipient && isAddressValid === false) return { kind: "invalidAddress" };
  if (destinationTagIssue) return { kind: "invalidDestinationTag" };
  if (memoIssue) return { kind: "invalidMemo" };
  if (!amount?.gt(0)) return { kind: "noAmount" };
  if (amount.gt(balance)) return { kind: "insufficientBalance" };

  if (fee?.gt(0) && !hasFeeRoom({ amount, balance, fee, gasBalance, isSweep })) return { kind: "insufficientFee" };

  if (!recipient) return { kind: "noAddress" };
  if (isAddressValid === null) return { kind: "checkingAddress" };
  if (isEstimatingFee) return { kind: "estimatingFee" };

  return null;
}

const DESTINATION_TAG_ISSUE_TEXT: Record<RippleDestinationTagIssue, string> = {
  invalidTag: "A destination tag is a whole number from 0 to 4294967295.",
  xAddressTagMismatch:
    "This address already includes a different destination tag. Use that tag or leave the field empty.",
};

const MEMO_ISSUE_TEXT: Record<StellarMemoIssue, string> = {
  invalidHash: "This memo type needs exactly 64 hex characters (0-9, a-f).",
  invalidId: "An ID memo can only contain digits, up to 18446744073709551615.",
  invalidMemo: "This memo isn’t valid for the memo type you chose.",
  memoTypeWithoutMemo: "This memo isn’t valid for the memo type you chose.",
  textTooLong: "A text memo can be at most 28 bytes. Shorten it or choose another memo type.",
  unsupportedMemoType: "This memo isn’t valid for the memo type you chose.",
};

export function getSendFieldIssueText({
  destinationTagIssue,
  memoIssue,
}: {
  destinationTagIssue: RippleDestinationTagIssue | null;
  memoIssue: StellarMemoIssue | null;
}) {
  if (destinationTagIssue) return DESTINATION_TAG_ISSUE_TEXT[destinationTagIssue];
  if (memoIssue) return MEMO_ISSUE_TEXT[memoIssue];
  return null;
}

export type RecipientState = "empty" | "checking" | "valid" | "invalid";

export function getRecipientState(recipient: string, isAddressValid: boolean | null): RecipientState {
  if (!recipient) return "empty";
  if (isAddressValid === null) return "checking";
  return isAddressValid ? "valid" : "invalid";
}
