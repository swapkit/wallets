"use client";

import type { AssetValue, Chain } from "@swapkit/helpers";
import type { RippleDestinationTagIssue } from "@swapkit/toolboxes/ripple";
import type { StellarMemoIssue } from "@swapkit/toolboxes/stellar";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "../../../../lib/utils";
import { AssetIcon } from "../../../components/simple/asset-icon";
import { ChainIcon } from "../../../components/simple/chain-icon";
import { Button } from "../../../components/ui/button";
import { FOCUS_RING } from "../../../components/ui/focus-ring";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../../components/ui/tooltip";
import { canReadClipboard, readClipboardText } from "../../../lib/clipboard-read";
import { truncateMiddle } from "../../../lib/truncate";
import { useFittedFontSize } from "../hooks/use-fitted-font-size";
import { AMOUNT_BASE_FONT_SIZE } from "../lib/amount-font-size";
import { formatSendAmount } from "../lib/send-fee-text";
import type { QuickAmountKey, QuickAmountOption } from "../lib/send-quick-amounts";
import { getSendFieldIssueText, type RecipientState, type SendBlocker } from "../lib/send-validation";
import { getStellarMemoType, STELLAR_MEMO_TYPES, type StellarMemoType } from "../lib/stellar-memo";
import { FormNotice } from "./drawer-feedback";
import { DrawerScreen } from "./drawer-layout";
import { InteractiveRow } from "./drawer-rows";
import { CardLine, SendCard, TextLink } from "./send-card";

const AMOUNT_TEXT = "sk-ui-font-semibold sk-ui-leading-[1.1] sk-ui-tracking-[-0.03em]";
const PLAIN_INPUT =
  "sk-ui-min-w-0 sk-ui-flex-1 sk-ui-border-0 sk-ui-bg-transparent sk-ui-p-0 sk-ui-outline-none placeholder:sk-ui-font-sans placeholder:sk-ui-text-muted-foreground";
const PILL_BUTTON = cn(
  "sk-ui-inline-flex sk-ui-h-8 sk-ui-shrink-0 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-full sk-ui-border-0 sk-ui-px-3.5 sk-ui-font-medium sk-ui-text-[13px] disabled:sk-ui-cursor-default disabled:sk-ui-opacity-50",
  FOCUS_RING,
);

function getContinueLabel(blocker: SendBlocker | null, ticker: string) {
  switch (blocker?.kind) {
    case "assetUnavailable":
      return "Choose another asset";
    case "noAmount":
      return "Enter an amount";
    case "noAddress":
      return "Add an address to continue";
    case "checkingAddress":
      return "Checking address…";
    case "estimatingFee":
      return "Estimating fee…";
    case "invalidAddress":
      return "Check the address";
    case "invalidDestinationTag":
      return "Check the destination tag";
    case "invalidMemo":
      return "Check the memo";
    case "insufficientBalance":
      return `Not enough ${ticker}`;
    case "insufficientFee":
      return "Not enough for the fee";
    default:
      return "Review";
  }
}

function getBlockerNotice({
  blocker,
  balance,
  gasTicker,
}: {
  blocker: SendBlocker | null;
  balance: AssetValue;
  gasTicker: string;
}) {
  switch (blocker?.kind) {
    case "assetUnavailable":
      return `${balance.ticker} is no longer available in this wallet.`;
    case "insufficientBalance":
      return `Not enough ${balance.ticker}. Your balance is ${formatSendAmount(balance)}.`;
    case "insufficientFee":
      if (!balance.isGasAsset) return `You need ${gasTicker} to pay the network fee.`;
      return `Not enough ${balance.ticker} left for the network fee.`;
    default:
      return null;
  }
}

function AssetPill({ balance, chainName, onClick }: { balance: AssetValue; chainName: string; onClick?: () => void }) {
  return (
    <InteractiveRow
      as="span"
      buttonProps={{ "aria-haspopup": "dialog", title: "Choose asset" }}
      className="sk-ui-inline-flex sk-ui-h-9 sk-ui-max-w-full sk-ui-items-center sk-ui-gap-2 sk-ui-rounded-full sk-ui-border-0 sk-ui-bg-bg-surface sk-ui-pr-3 sk-ui-pl-1.5 sk-ui-text-foreground sk-ui-text-sm"
      onClick={onClick}>
      <AssetIcon asset={balance.toString()} className="sk-ui-size-6 sk-ui-shrink-0" showSmallIcon={false} />
      <span className="sk-ui-font-semibold">{balance.ticker}</span>
      <span className="sk-ui-truncate sk-ui-text-muted-foreground sk-ui-text-xs">{chainName}</span>
      {onClick && <ChevronDown className="sk-ui-size-3.5 sk-ui-shrink-0 sk-ui-text-muted-foreground" />}
    </InteractiveRow>
  );
}

function AmountField({
  value,
  fullValue,
  ticker,
  fiat,
  onChange,
}: {
  value: string;
  fullValue?: string;
  ticker: string;
  fiat: string | null;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const shown = value || "0";
  const { containerRef, measureRef, reservedRef, fontSize, width } = useFittedFontSize();

  return (
    <div className="sk-ui-flex sk-ui-w-full sk-ui-flex-col sk-ui-items-center sk-ui-gap-1.5">
      <div
        className="sk-ui-relative sk-ui-flex sk-ui-w-full sk-ui-items-baseline sk-ui-justify-center sk-ui-gap-2"
        ref={containerRef}>
        <span
          aria-hidden="true"
          className="sk-ui-pointer-events-none sk-ui-invisible sk-ui-absolute sk-ui-top-0 sk-ui-left-0 sk-ui-size-0 sk-ui-overflow-hidden">
          <span
            className={cn(AMOUNT_TEXT, "sk-ui-inline-block sk-ui-whitespace-pre")}
            ref={measureRef}
            style={{ fontSize: AMOUNT_BASE_FONT_SIZE }}>
            {shown}
          </span>
        </span>
        <label className="sk-ui-sr-only" htmlFor={id}>
          Amount
        </label>
        {/* The tooltip stays mounted so the focused input is never remounted. */}
        <TooltipProvider delayDuration={200}>
          <Tooltip open={fullValue ? undefined : false}>
            <TooltipTrigger asChild>
              <input
                autoComplete="off"
                className={cn(
                  AMOUNT_TEXT,
                  "sk-ui-min-w-0 sk-ui-max-w-full sk-ui-border-0 sk-ui-bg-transparent sk-ui-p-0 sk-ui-text-right sk-ui-text-foreground sk-ui-outline-none placeholder:sk-ui-text-muted-foreground",
                )}
                id={id}
                inputMode="decimal"
                onChange={(event) => onChange(event.target.value)}
                placeholder="0"
                style={{ fontSize, width: width || undefined }}
                value={value}
              />
            </TooltipTrigger>
            <TooltipContent side="top">{fullValue}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <span
          className="sk-ui-shrink-0 sk-ui-font-medium sk-ui-text-muted-foreground sk-ui-text-xl sk-ui-leading-7"
          ref={reservedRef}>
          {ticker}
        </span>
      </div>
      <span className="sk-ui-min-h-5 sk-ui-text-muted-foreground sk-ui-text-sm">{fiat ?? " "}</span>
    </div>
  );
}

function QuickAmounts({
  available,
  options,
  selected,
  onSelect,
}: {
  available: string;
  options: QuickAmountOption[];
  selected: QuickAmountKey | null;
  onSelect: (key: QuickAmountKey) => void;
}) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-2">
      <fieldset className="sk-ui-m-0 sk-ui-flex sk-ui-min-w-0 sk-ui-gap-2 sk-ui-border-0 sk-ui-p-0">
        <legend className="sk-ui-sr-only">Quick amounts</legend>
        {options.map(({ disabled, key, label }) => (
          <button
            aria-pressed={selected === key}
            className={cn(
              PILL_BUTTON,
              "sk-ui-min-w-16",
              selected === key
                ? "sk-ui-bg-primary-button sk-ui-text-primary-button-foreground"
                : "sk-ui-bg-bg-surface sk-ui-text-foreground enabled:hover:sk-ui-bg-bg-hover",
            )}
            disabled={disabled}
            key={key}
            onClick={() => onSelect(key)}
            type="button">
            {label}
          </button>
        ))}
      </fieldset>
      <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">{`Available ${available}`}</span>
    </div>
  );
}

function ValidRecipient({
  chain,
  chainName,
  recipient,
  onClear,
}: {
  chain: Chain;
  chainName: string;
  recipient: string;
  onClear: () => void;
}) {
  return (
    <div className="sk-ui-flex sk-ui-min-h-9 sk-ui-items-center sk-ui-gap-3">
      <ChainIcon chain={chain} className="sk-ui-size-8 sk-ui-shrink-0" />
      <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col" title={recipient}>
        <span className="sk-ui-sr-only">{recipient}</span>
        <span
          aria-hidden="true"
          className="sk-ui-truncate sk-ui-font-medium sk-ui-font-mono sk-ui-text-[15px] sk-ui-text-foreground sk-ui-leading-5">
          {truncateMiddle(recipient, { end: 6, start: 10 })}
        </span>
        <span className="sk-ui-flex sk-ui-items-center sk-ui-gap-1 sk-ui-text-success-foreground sk-ui-text-xs sk-ui-leading-4">
          <Check className="sk-ui-size-3.5 sk-ui-shrink-0" />
          {`${chainName} address`}
        </span>
      </span>
      <Button aria-label="Clear address" onClick={onClear} size="icon-sm" variant="ghost">
        <X className="sk-ui-size-[18px]" />
      </Button>
    </div>
  );
}

const OPTIONAL_FIELD_PLACEHOLDER = "Optional. Exchanges often need it";

function StellarMemoTypePicker({
  value,
  onChange,
}: {
  value: StellarMemoType;
  onChange: (value: StellarMemoType) => void;
}) {
  return (
    <fieldset className="sk-ui-m-0 sk-ui-flex sk-ui-min-w-0 sk-ui-gap-1 sk-ui-border-0 sk-ui-p-0">
      <legend className="sk-ui-sr-only">Memo type</legend>
      {STELLAR_MEMO_TYPES.map(({ key, label }) => (
        <button
          aria-pressed={value === key}
          className={cn(
            "sk-ui-inline-flex sk-ui-h-6 sk-ui-items-center sk-ui-rounded-full sk-ui-border-0 sk-ui-px-2.5 sk-ui-font-medium sk-ui-text-xs",
            FOCUS_RING,
            value === key
              ? "sk-ui-bg-primary-button sk-ui-text-primary-button-foreground"
              : "sk-ui-bg-bg-hover sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
          )}
          key={key}
          onClick={() => onChange(key)}
          type="button">
          {label}
        </button>
      ))}
    </fieldset>
  );
}

function MemoField({
  isInvalid,
  memo,
  placeholder,
  typePicker,
  onChange,
}: {
  isInvalid: boolean;
  memo: string;
  placeholder: string;
  typePicker?: ReactNode;
  onChange: (v: string) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!inputRef.current?.value) inputRef.current?.focus();
  }, []);

  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5 sk-ui-border-0 sk-ui-border-border sk-ui-border-t sk-ui-border-solid sk-ui-pt-3">
      <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-2">
        <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
          Memo
        </label>
        {typePicker}
      </div>
      <input
        aria-invalid={isInvalid}
        autoComplete="off"
        className={cn(
          PLAIN_INPUT,
          "sk-ui-h-7 sk-ui-font-mono sk-ui-text-sm placeholder:sk-ui-text-sm",
          isInvalid ? "sk-ui-text-error-foreground" : "sk-ui-text-foreground",
        )}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        ref={inputRef}
        spellCheck={false}
        value={memo}
      />
    </div>
  );
}

function DestinationTagField({
  input,
  isInvalid,
  onChange,
}: {
  input: string;
  isInvalid: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();

  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5 sk-ui-border-0 sk-ui-border-border sk-ui-border-t sk-ui-border-solid sk-ui-pt-3">
      <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
        Destination tag
      </label>
      <input
        aria-invalid={isInvalid}
        autoComplete="off"
        className={cn(
          PLAIN_INPUT,
          "sk-ui-h-7 sk-ui-font-mono sk-ui-text-sm placeholder:sk-ui-text-sm",
          isInvalid ? "sk-ui-text-error-foreground" : "sk-ui-text-foreground",
        )}
        id={id}
        inputMode="numeric"
        onChange={(event) => onChange(event.target.value)}
        placeholder={OPTIONAL_FIELD_PLACEHOLDER}
        spellCheck={false}
        value={input}
      />
    </div>
  );
}

function RecipientCard({
  chain,
  chainName,
  recipient,
  state,
  memo,
  isMemoInvalid,
  memoPlaceholder,
  memoTypePicker,
  showMemo,
  onChange,
  onMemoChange,
  children,
}: {
  chain: Chain;
  chainName: string;
  recipient: string;
  state: RecipientState;
  memo: string;
  isMemoInvalid: boolean;
  memoPlaceholder: string;
  memoTypePicker?: ReactNode;
  showMemo: boolean;
  onChange: (value: string) => void;
  onMemoChange: (value: string) => void;
  children?: ReactNode;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const focusOnInput = useRef(false);
  const [canPaste, setCanPaste] = useState(false);
  const isValid = state === "valid";

  useEffect(() => setCanPaste(canReadClipboard()), []);

  useEffect(() => {
    if (isValid || !focusOnInput.current) return;
    focusOnInput.current = false;
    inputRef.current?.focus();
  }, [isValid]);

  const handlePaste = async () => {
    const text = await readClipboardText();
    if (text === null) setCanPaste(false);
    if (text) onChange(text);
    else inputRef.current?.focus();
  };

  return (
    <SendCard className="focus-within:sk-ui-ring-1 focus-within:sk-ui-ring-ring">
      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
        {isValid ? (
          <>
            <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">To</span>
            <ValidRecipient
              chain={chain}
              chainName={chainName}
              onClear={() => {
                focusOnInput.current = true;
                onChange("");
              }}
              recipient={recipient}
            />
          </>
        ) : (
          <>
            <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
              To
            </label>
            <div className="sk-ui-flex sk-ui-min-h-9 sk-ui-items-center sk-ui-gap-3">
              <input
                aria-invalid={state === "invalid"}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                className={cn(
                  PLAIN_INPUT,
                  "sk-ui-h-9 sk-ui-font-mono sk-ui-text-sm placeholder:sk-ui-text-base",
                  state === "invalid" ? "sk-ui-text-error-foreground" : "sk-ui-text-foreground",
                )}
                id={id}
                onChange={(event) => onChange(event.target.value)}
                placeholder="Address"
                ref={inputRef}
                spellCheck={false}
                value={recipient}
              />
              {state === "checking" && (
                <Loader2
                  aria-label="Checking address"
                  className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-animate-spin sk-ui-text-muted-foreground"
                  role="status"
                />
              )}
              {state === "empty" && canPaste && (
                <button
                  className={cn(PILL_BUTTON, "sk-ui-bg-bg-hover sk-ui-text-foreground hover:sk-ui-bg-bg-active")}
                  onClick={handlePaste}
                  type="button">
                  Paste
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {showMemo && (
        <MemoField
          isInvalid={isMemoInvalid}
          memo={memo}
          onChange={onMemoChange}
          placeholder={memoPlaceholder}
          typePicker={memoTypePicker}
        />
      )}
      {children}
    </SendCard>
  );
}

function getTotal(amount: AssetValue | null, feeTotal: string | null) {
  if (!amount?.gt(0)) return null;
  return feeTotal ? `${formatSendAmount(amount)} + ${feeTotal}` : formatSendAmount(amount);
}

function getSummaryLine({
  amount,
  feeTotal,
  isNativeMax,
  sweepReceive,
}: {
  amount: AssetValue | null;
  feeTotal: string | null;
  isNativeMax: boolean;
  sweepReceive?: AssetValue | null;
}) {
  if (!isNativeMax) {
    const total = getTotal(amount, feeTotal);
    return total ? { label: "Total", value: total } : null;
  }
  return sweepReceive ? { label: "Recipient gets", value: `≈ ${formatSendAmount(sweepReceive)}` } : null;
}

export function SendFormScreen({
  amount,
  amountDisplay,
  amountFull,
  amountUsd,
  balance,
  blocker,
  chain,
  chainName,
  destinationTagInput,
  destinationTagIssue,
  feeLabel,
  feeNote,
  feeTotal,
  feeWarning,
  gasTicker,
  hasAssetChoice,
  hasDestinationTag,
  hasMemoField,
  isNativeMax,
  memo,
  memoIssue,
  memoType,
  quickAmounts,
  recipient,
  recipientState,
  selectedQuickAmount,
  sweepReceive,
  onAmountChange,
  onBack,
  onContinue,
  onDestinationTagChange,
  onMemoChange,
  onMemoTypeChange,
  onOpenAssets,
  onOpenFee,
  onQuickAmount,
  onRecipientChange,
}: {
  amount: AssetValue | null;
  amountDisplay: string;
  amountFull?: string;
  amountUsd: string | null;
  balance: AssetValue;
  blocker: SendBlocker | null;
  chain: Chain;
  chainName: string;
  destinationTagInput: string;
  destinationTagIssue: RippleDestinationTagIssue | null;
  feeLabel: string;
  feeNote?: string;
  feeTotal: string | null;
  feeWarning: string | null;
  gasTicker: string;
  hasAssetChoice: boolean;
  hasDestinationTag: boolean;
  hasMemoField: boolean;
  isNativeMax: boolean;
  memo: string;
  memoIssue: StellarMemoIssue | null;
  memoType?: StellarMemoType;
  quickAmounts: QuickAmountOption[];
  recipient: string;
  recipientState: RecipientState;
  selectedQuickAmount: QuickAmountKey | null;
  sweepReceive?: AssetValue | null;
  onAmountChange: (value: string) => void;
  onBack: () => void;
  onContinue: () => void;
  onDestinationTagChange: (value: string) => void;
  onMemoChange: (value: string) => void;
  onMemoTypeChange: (value: StellarMemoType) => void;
  onOpenAssets: () => void;
  onOpenFee?: () => void;
  onQuickAmount: (key: QuickAmountKey) => void;
  onRecipientChange: (value: string) => void;
}) {
  const [isMemoOpen, setIsMemoOpen] = useState(false);
  const notice = getBlockerNotice({ balance, blocker, gasTicker });
  const showMemo = hasMemoField && (isMemoOpen || memo !== "");
  const summaryLine = getSummaryLine({ amount, feeTotal, isNativeMax, sweepReceive });
  const fieldIssue = getSendFieldIssueText({ destinationTagIssue, memoIssue });

  return (
    <DrawerScreen
      footer={
        <Button disabled={!!blocker} onClick={onContinue} size="block" variant="primary">
          {getContinueLabel(blocker, balance.ticker)}
        </Button>
      }
      onBack={onBack}
      title="Send">
      <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-4 sk-ui-pt-1">
        <AssetPill balance={balance} chainName={chainName} onClick={hasAssetChoice ? onOpenAssets : undefined} />
        <AmountField
          fiat={amountUsd}
          fullValue={amountFull}
          onChange={onAmountChange}
          ticker={balance.ticker}
          value={amountDisplay}
        />
        <QuickAmounts
          available={formatSendAmount(balance)}
          onSelect={onQuickAmount}
          options={quickAmounts}
          selected={selectedQuickAmount}
        />
      </div>

      {notice && <FormNotice tone="error">{notice}</FormNotice>}
      {!notice && feeWarning && <FormNotice tone="warning">{feeWarning}</FormNotice>}

      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
        <RecipientCard
          chain={chain}
          chainName={chainName}
          isMemoInvalid={!!memoIssue}
          memo={memo}
          memoPlaceholder={getStellarMemoType(memoType)?.placeholder ?? OPTIONAL_FIELD_PLACEHOLDER}
          memoTypePicker={memoType && <StellarMemoTypePicker onChange={onMemoTypeChange} value={memoType} />}
          onChange={onRecipientChange}
          onMemoChange={onMemoChange}
          recipient={recipient}
          showMemo={showMemo}
          state={recipientState}>
          {hasDestinationTag && (
            <DestinationTagField
              input={destinationTagInput}
              isInvalid={!!destinationTagIssue}
              onChange={onDestinationTagChange}
            />
          )}
        </RecipientCard>
        {blocker?.kind === "invalidAddress" && (
          <FormNotice tone="error">
            {`This isn’t a ${chainName} address. Only send ${balance.ticker} to a ${chainName} address.`}
          </FormNotice>
        )}
        {fieldIssue && <FormNotice tone="error">{fieldIssue}</FormNotice>}
        {hasMemoField && !showMemo && (
          <div>
            <TextLink onClick={() => setIsMemoOpen(true)}>Add memo</TextLink>
          </div>
        )}
      </div>

      <SendCard>
        <CardLine label="Network fee" note={feeNote} onClick={onOpenFee} value={feeLabel} />
        {summaryLine && <CardLine label={summaryLine.label} value={summaryLine.value} />}
      </SendCard>
    </DrawerScreen>
  );
}
