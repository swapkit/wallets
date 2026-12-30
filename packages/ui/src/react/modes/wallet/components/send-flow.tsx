"use client";

import { AssetValue, type Chain, FeeOption, type GenericTransferParams, type WalletOption } from "@swapkit/helpers";
import { useState } from "react";
import { formatCurrency } from "../../../../lib/utils";
import { type SendConfirmDetails, SendConfirmDialog } from "../../../components/dialogs/send-confirm-dialog";
import { showModal } from "../../../hooks/use-modal";
import { useTokenPrices } from "../../../hooks/use-token-prices";
import { getBalanceUsd } from "../../../lib/balance";
import { getChainName } from "../../../lib/chain-catalog";
import { assertSenderUnchanged, SenderChangedError } from "../../../lib/sender-change";
import { useSwapKit, useSwapKitStore } from "../../../swapkit-context";
import type { BalanceDetails } from "../../../types";
import { useAddressValidation, useFeeEstimates } from "../hooks/use-send-estimates";
import { getAssetDecimals, normalizeAmountInput, parseSendAmount } from "../lib/amount-input";
import { addSendBreadcrumb, getSendErrorDetail, getSendFailure, reportSendError } from "../lib/send-errors";
import { FEE_LABELS, getSendFeeOptions, hasFeePriority, walletSetsFee } from "../lib/send-fee-priority";
import {
  getKnownSendFeeText,
  getSendFeeDetail,
  getSendFeeNote,
  getSendFeeStatusText,
  getSendFeeTokenText,
  getUnestimatedFeeWarning,
  withFeePriority,
} from "../lib/send-fee-text";
import { canSendMax, getSweepReceiveAmount } from "../lib/send-max";
import {
  getQuickAmount,
  getQuickAmountField,
  getQuickAmountOptions,
  getSelectedQuickAmount,
  type QuickAmountKey,
} from "../lib/send-quick-amounts";
import { getRecipientState, getSendBlocker, readSendFields } from "../lib/send-validation";
import { getMemoTypeForChain, getStellarMemoType, type StellarMemoType } from "../lib/stellar-memo";
import { SendFormScreen } from "./send-form";
import { AssetScreen, FeeScreen, OutcomeScreen, type SendSummary, SentScreen, SigningScreen } from "./send-screens";

type Step = "form" | "asset" | "fee" | "signing" | "sent" | "cancelled" | "failed";

type SendParams = GenericTransferParams & { destinationTag?: number; memoType?: StellarMemoType };

type UsdOf = (value: AssetValue | null | undefined) => string | null;

function getGasSweep({
  amount,
  balance,
  fee,
  isSweep,
}: {
  amount: AssetValue | null;
  balance: AssetValue | null;
  fee: AssetValue | null | undefined;
  isSweep: boolean;
}) {
  if (!(isSweep && amount && balance?.isGasAsset)) return null;
  const receive = getSweepReceiveAmount({ amount, fee });
  const share = receive ? "the recipient gets about the amount shown" : "the recipient gets slightly less";
  return { note: `Max sends your whole balance. The network fee is taken from it, so ${share}.`, receive };
}

function getUnavailableAsset(assetId: string) {
  if (!assetId) return null;
  try {
    return AssetValue.from({ asset: assetId, value: 0 });
  } catch {
    return null;
  }
}

function useSelectedAsset(assets: AssetValue[], initialAsset?: string) {
  const defaultAssetId = (assets.find((asset) => asset.isGasAsset) ?? assets[0])?.toString() ?? "";
  const [assetId, setAssetId] = useState(() => initialAsset ?? defaultAssetId);
  if (!assetId && defaultAssetId) setAssetId(defaultAssetId);

  const selectedBalance = assets.find((asset) => asset.toString() === assetId) ?? null;
  return { assetId, selectedBalance, setAssetId, shownAsset: selectedBalance ?? getUnavailableAsset(assetId) };
}

// The form belongs to the account it was opened with, so a changed account needs a new one.
function getRetry(error: unknown, backToForm: () => void, onExit: () => void) {
  return error instanceof SenderChangedError ? onExit : backToForm;
}

export function SendFlow({
  address: sender,
  chain,
  balances,
  initialAsset,
  walletName,
  walletType,
  onExit,
}: {
  address: string;
  chain: Chain;
  balances: BalanceDetails[];
  initialAsset?: string;
  walletName: string;
  walletType: WalletOption | null;
  onExit: () => void;
}) {
  const { swapKit, refreshBalances } = useSwapKit();
  const { pricesByTokenId } = useTokenPrices();
  const chainName = getChainName(chain);
  const hasPriority = hasFeePriority(chain, walletType);
  const isFeeApproximate = walletSetsFee(chain, walletType);
  const assets = balances.map(({ balance }) => balance);
  const gasBalance = assets.find((asset) => asset.isGasAsset) ?? null;
  const gasTicker = gasBalance?.ticker ?? "the network’s coin";
  const telemetry = { chain, walletType };

  const [step, setStep] = useState<Step>("form");
  const { assetId, selectedBalance, setAssetId, shownAsset: balance } = useSelectedAsset(assets, initialAsset);
  const [amountInput, setAmountInput] = useState("");
  const [filledQuickAmount, setFilledQuickAmount] = useState<QuickAmountKey | null>(null);
  const [recipient, setRecipient] = useState("");
  const [memo, setMemo] = useState("");
  const [destinationTagInput, setDestinationTagInput] = useState("");
  const [selectedMemoType, setMemoType] = useState<StellarMemoType>("text");
  const [selectedFeeOption, setFeeOption] = useState<FeeOption>(FeeOption.Average);
  const [txHash, setTxHash] = useState("");
  const [sendError, setSendError] = useState<unknown>(null);
  const [submitted, setSubmitted] = useState<SendSummary | null>(null);

  const feeOption = hasPriority ? selectedFeeOption : FeeOption.Average;
  const trimmedRecipient = recipient.trim();
  const isAddressValid = useAddressValidation(chain, trimmedRecipient);
  const estimateRecipient = isAddressValid ? trimmedRecipient : sender;
  const amount = parseSendAmount(selectedBalance, amountInput);
  const selectedQuickAmount = selectedBalance
    ? getSelectedQuickAmount({ amountInput, balance: selectedBalance, isMaxSelected: filledQuickAmount === "max" })
    : null;
  const isSweep = selectedQuickAmount === "max";
  // Only amounts filled by a quick button are shortened, so typing a matching value is never rewritten.
  const amountField = getQuickAmountField(amountInput, filledQuickAmount);

  const { estimates, isEstimating } = useFeeEstimates({
    amount: amount?.gt(0) ? amount.getValue("string") : "",
    balance: selectedBalance,
    feeOptions: getSendFeeOptions(chain, walletType),
    recipient: estimateRecipient,
    sender,
    sweep: isSweep,
  });
  const fee = estimates[feeOption];
  const gasSweep = getGasSweep({ amount, balance: selectedBalance, fee, isSweep });

  const memoType = getMemoTypeForChain(chain, selectedMemoType);
  const fields = readSendFields({ chain, destinationTagInput, memo, memoType, recipient: trimmedRecipient });

  if (submitted && step === "signing") return <SigningScreen summary={submitted} />;

  if (submitted && step === "sent") {
    return <SentScreen chain={chain} onDone={onExit} summary={submitted} txHash={txHash} />;
  }

  if (!balance) return null;

  const blocker = getSendBlocker({
    amount,
    balance: selectedBalance,
    destinationTagIssue: fields.destinationTagIssue,
    fee: fee ?? null,
    gasBalance,
    isAddressValid,
    isEstimatingFee: isEstimating,
    isSweep,
    memoIssue: fields.memoIssue,
    recipient: trimmedRecipient,
  });

  const usdOf: UsdOf = (value) => {
    const usd = value ? getBalanceUsd(value, pricesByTokenId) : null;
    return usd === null ? null : formatCurrency(usd);
  };

  const priority = hasPriority ? FEE_LABELS[feeOption] : undefined;
  const getFeeLabel = (option: FeeOption) =>
    getSendFeeStatusText(estimates[option], usdOf(estimates[option]), isEstimating);

  const feeTotal = getKnownSendFeeText(fee, usdOf(fee), isEstimating, isFeeApproximate);

  const handleAmountChange = (value: string) => {
    const normalized = normalizeAmountInput(value, getAssetDecimals(balance));
    if (normalized === null) return;
    setAmountInput(normalized);
    setFilledQuickAmount(null);
  };

  const handleSend = async (params: SendParams, summary: SendSummary) => {
    if (!swapKit) return;
    setSubmitted(summary);
    setStep("signing");
    setSendError(null);
    addSendBreadcrumb("sign", telemetry);
    try {
      assertSenderUnchanged({
        activeClient: useSwapKitStore.getState().swapKit,
        chain,
        reviewedSender: sender,
        swapKit,
      });
      const hash = await swapKit.transfer(params);
      setTxHash(String(hash));
      setStep("sent");
      addSendBreadcrumb("sent", telemetry);
    } catch (error) {
      setSendError(error);
      setStep(reportSendError(error, telemetry));
    } finally {
      void refreshBalances();
    }
  };

  const backToForm = () => setStep("form");

  const confirmSend = async () => {
    if (!amount || blocker) return;
    const params: SendParams = {
      assetValue: amount,
      destinationTag: fields.destinationTag,
      feeOptionKey: feeOption,
      memo: fields.memo || undefined,
      memoType: fields.memoType,
      recipient: trimmedRecipient,
      ...(isSweep && { sweep: true }),
    };
    const shownAmount = gasSweep?.receive ?? amount;
    const summary: SendSummary = {
      amount: shownAmount,
      fee,
      isEstimate: !!gasSweep,
      isFeeApproximate,
      recipient: trimmedRecipient,
      walletName,
    };
    const details: SendConfirmDetails = {
      amount: shownAmount.getValue("string"),
      amountUSD: usdOf(shownAmount) ?? undefined,
      asset: params.assetValue.toString(),
      destinationTag: fields.destinationTag?.toString(),
      fee: getSendFeeTokenText(fee, isFeeApproximate),
      feeDetail: getSendFeeDetail({ fee, isApproximate: isFeeApproximate, priority, usd: usdOf(fee) }),
      memo: params.memo,
      memoType: getStellarMemoType(memoType)?.label,
      network: chainName,
      note: gasSweep?.note,
      recipient: params.recipient,
    };
    addSendBreadcrumb("review", telemetry);
    const { confirmed } = await showModal(<SendConfirmDialog details={details} />);
    if (confirmed) await handleSend(params, summary);
    else addSendBreadcrumb("form", telemetry);
  };

  if (step === "asset") {
    return (
      <AssetScreen
        balances={assets}
        onBack={backToForm}
        onSelect={(asset) => {
          setAssetId(asset);
          setAmountInput("");
          setFilledQuickAmount(null);
          setStep("form");
        }}
        selected={assetId}
      />
    );
  }

  if (step === "fee" && hasPriority) {
    return (
      <FeeScreen
        chainName={chainName}
        feeOption={feeOption}
        getFeeLabel={getFeeLabel}
        onBack={backToForm}
        onSelect={setFeeOption}
      />
    );
  }

  if (step === "cancelled" || step === "failed") {
    return (
      <OutcomeScreen
        chainName={chainName}
        errorDetail={sendError ? getSendErrorDetail(sendError) : undefined}
        failure={getSendFailure(sendError)}
        kind={step}
        onExit={onExit}
        onRetry={getRetry(sendError, backToForm, onExit)}
        walletName={submitted?.walletName ?? walletName}
      />
    );
  }

  return (
    <SendFormScreen
      amount={amount}
      amountDisplay={amountField.display}
      amountFull={amountField.full}
      amountUsd={usdOf(amount || balance.set(0))}
      balance={balance}
      blocker={blocker}
      chain={chain}
      chainName={chainName}
      destinationTagInput={destinationTagInput}
      destinationTagIssue={fields.destinationTagIssue}
      feeLabel={withFeePriority(priority, getSendFeeStatusText(fee, usdOf(fee), isEstimating, isFeeApproximate))}
      feeNote={getSendFeeNote(feeTotal, isFeeApproximate)}
      feeTotal={feeTotal}
      feeWarning={getUnestimatedFeeWarning({ amount, balance: selectedBalance, fee, gasTicker, isEstimating })}
      gasTicker={gasTicker}
      hasAssetChoice={assets.length > (selectedBalance ? 1 : 0)}
      hasDestinationTag={fields.hasDestinationTag}
      hasMemoField={fields.hasMemoField}
      isNativeMax={!!gasSweep}
      memo={memo}
      memoIssue={fields.memoIssue}
      memoType={memoType}
      onAmountChange={handleAmountChange}
      onBack={onExit}
      onContinue={() => void confirmSend()}
      onDestinationTagChange={setDestinationTagInput}
      onMemoChange={setMemo}
      onMemoTypeChange={setMemoType}
      onOpenAssets={() => setStep("asset")}
      onOpenFee={hasPriority ? () => setStep("fee") : undefined}
      onQuickAmount={(key) => {
        setAmountInput(getQuickAmount(balance, key) ?? "");
        setFilledQuickAmount(key);
      }}
      onRecipientChange={setRecipient}
      quickAmounts={getQuickAmountOptions({ balance, hasMax: canSendMax({ balance, walletType }) })}
      recipient={recipient}
      recipientState={getRecipientState(trimmedRecipient, isAddressValid)}
      selectedQuickAmount={selectedQuickAmount}
      sweepReceive={gasSweep?.receive}
    />
  );
}
