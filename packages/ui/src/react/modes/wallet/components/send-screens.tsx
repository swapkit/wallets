"use client";

import type { AssetValue, Chain, FeeOption } from "@swapkit/helpers";
import { Check, CircleAlert, Loader2, ShieldCheck, X } from "lucide-react";
import { AssetIcon } from "../../../components/simple/asset-icon";
import { getSafeExplorerTxUrl, TxHashLink } from "../../../components/simple/tx-hash-link";
import { Button } from "../../../components/ui/button";
import { formatTokenAmountExact } from "../../../lib/format-token-amount-exact";
import { truncateMiddle } from "../../../lib/truncate";
import { FEE_LABELS, SEND_FEE_OPTIONS } from "../lib/send-fee-priority";
import { formatSendAmount, getSendFeeTokenText } from "../lib/send-fee-text";
import { StatusMessage } from "./drawer-feedback";
import { DrawerScreen } from "./drawer-layout";
import { RadioMark, Row, RowGroup } from "./drawer-rows";
import { CardField, CardLine, SendCard } from "./send-card";

export function AssetScreen({
  balances,
  selected,
  onBack,
  onSelect,
}: {
  balances: AssetValue[];
  selected: string;
  onBack: () => void;
  onSelect: (asset: string) => void;
}) {
  return (
    <DrawerScreen onBack={onBack} title="Choose asset">
      <RowGroup card>
        {balances.map((option) => (
          <Row
            extra={formatTokenAmountExact(option)}
            key={option.toString()}
            onClick={() => onSelect(option.toString())}
            strong
            trailing={<RadioMark checked={option.toString() === selected} />}
            value={
              <span className="sk-ui-flex sk-ui-items-center sk-ui-gap-3">
                <AssetIcon asset={option.toString()} className="sk-ui-size-8 sk-ui-shrink-0" />
                {option.ticker}
              </span>
            }
          />
        ))}
      </RowGroup>
    </DrawerScreen>
  );
}

export function FeeScreen({
  chainName,
  feeOption,
  getFeeLabel,
  onBack,
  onSelect,
}: {
  chainName: string;
  feeOption: FeeOption;
  getFeeLabel: (option: FeeOption) => string;
  onBack: () => void;
  onSelect: (option: FeeOption) => void;
}) {
  return (
    <DrawerScreen
      footer={
        <Button onClick={onBack} size="block" variant="primary">
          Done
        </Button>
      }
      onBack={onBack}
      title="Network fee">
      <p className="sk-ui-m-0 sk-ui-text-muted-foreground sk-ui-text-sm sk-ui-leading-[1.45]">
        {`A higher fee gets your payment confirmed sooner. It goes to the ${chainName} network, not to SwapKit.`}
      </p>
      <RowGroup card>
        {SEND_FEE_OPTIONS.map((option) => (
          <Row
            extra={getFeeLabel(option)}
            key={option}
            onClick={() => onSelect(option)}
            strong
            trailing={<RadioMark checked={option === feeOption} />}
            value={FEE_LABELS[option]}
          />
        ))}
      </RowGroup>
    </DrawerScreen>
  );
}

export type SendSummary = {
  amount: AssetValue;
  fee: AssetValue | null | undefined;
  isEstimate?: boolean;
  recipient: string;
  walletName: string;
};

function formatSummaryAmount({ amount, isEstimate }: SendSummary) {
  return isEstimate ? `≈ ${formatSendAmount(amount)}` : formatSendAmount(amount);
}

export function SigningScreen({ summary }: { summary: SendSummary }) {
  const { fee, recipient, walletName } = summary;

  return (
    <DrawerScreen
      footer={
        <Button className="sk-ui-text-foreground" disabled size="block" variant="secondary">
          <Loader2 className="sk-ui-size-4 sk-ui-animate-spin" />
          {`Waiting for ${walletName}…`}
        </Button>
      }
      title={`Confirm in ${walletName}`}>
      <StatusMessage
        icon={ShieldCheck}
        text="Make sure your wallet shows the same address and amount, then approve."
        title={`Check ${walletName}`}
        tone="info"
      />
      <SendCard>
        <CardField label="To" mono>
          {recipient}
        </CardField>
        <CardLine label="Amount" value={formatSummaryAmount(summary)} />
        <CardLine label="Network fee" value={getSendFeeTokenText(fee)} />
      </SendCard>
    </DrawerScreen>
  );
}

export function SentScreen({
  chain,
  summary,
  txHash,
  onDone,
}: {
  chain: Chain;
  summary: SendSummary;
  txHash: string;
  onDone: () => void;
}) {
  const explorerUrl = getSafeExplorerTxUrl(chain, txHash);
  const recipient = truncateMiddle(summary.recipient, { end: 4, start: 6 });

  return (
    <DrawerScreen
      footer={
        <Button onClick={onDone} size="block" variant="primary">
          Done
        </Button>
      }
      title="Sent">
      <StatusMessage
        icon={Check}
        text={`${formatSummaryAmount(summary)} to ${recipient}. It confirms once the network picks it up.`}
        title="Payment sent"
        tone="success"
      />
      <SendCard>
        <CardLine label="Transaction" value={<TxHashLink chain={chain} explorerUrl={explorerUrl} txHash={txHash} />} />
      </SendCard>
    </DrawerScreen>
  );
}

export function OutcomeScreen({
  kind,
  chainName,
  walletName,
  failure,
  errorDetail,
  onRetry,
  onExit,
}: {
  kind: "cancelled" | "failed";
  chainName: string;
  walletName: string;
  failure: { canRetry: boolean; header: string; text: string; title: string };
  errorDetail?: string;
  onRetry: () => void;
  onExit: () => void;
}) {
  const isCancelled = kind === "cancelled";
  const canRetry = isCancelled || failure.canRetry;

  return (
    <DrawerScreen
      footer={
        <>
          {canRetry && (
            <Button onClick={onRetry} size="block" variant="primary">
              Try again
            </Button>
          )}
          <Button
            onClick={onExit}
            size={canRetry ? "block-sm" : "block"}
            variant={canRetry ? "ghost-strong" : "primary"}>
            {`Back to ${chainName}`}
          </Button>
        </>
      }
      title={isCancelled ? "Cancelled" : failure.header}>
      {isCancelled ? (
        <StatusMessage
          icon={X}
          text="Nothing was sent. You can try again whenever you’re ready."
          title={`Cancelled in ${walletName}`}
          tone="muted"
        />
      ) : (
        <StatusMessage icon={CircleAlert} text={failure.text} title={failure.title} tone="error" />
      )}
      {!isCancelled && errorDetail && (
        <details className="sk-ui-rounded-card sk-ui-bg-bg-surface sk-ui-px-4 sk-ui-py-3 sk-ui-text-muted-foreground sk-ui-text-xs">
          <summary className="sk-ui-cursor-pointer">Technical details</summary>
          <pre className="sk-ui-m-0 sk-ui-mt-2 sk-ui-whitespace-pre-wrap sk-ui-break-all sk-ui-font-mono">
            {errorDetail}
          </pre>
        </details>
      )}
    </DrawerScreen>
  );
}
