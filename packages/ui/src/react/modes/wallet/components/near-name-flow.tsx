"use client";

import { Chain } from "@swapkit/helpers";
import { Check, CircleAlert, Loader2, ShieldCheck, X } from "lucide-react";
import { useId, useState } from "react";
import { TxHashLink } from "../../../components/simple/tx-hash-link";
import { Button } from "../../../components/ui/button";
import { getErrorKey } from "../../../lib/api-errors";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";
import { addSentryBreadcrumb, captureWidgetError } from "../../../sentry";
import { useSwapKit } from "../../../swapkit-context";
import type { BalanceDetails } from "../../../types";
import {
  getNearNameFailure,
  getNearNameInitialBalance,
  getNearNameInsufficientMessage,
  getNearNameIssue,
  getNearNameRequiredBalance,
  type NearNameFailure,
  normalizeNearName,
} from "../lib/near-name";
import { CopyAddressButton } from "./copy-address-button";
import { FormNotice, StatusMessage } from "./drawer-feedback";
import { DrawerScreen } from "./drawer-layout";
import { Row, RowGroup } from "./drawer-rows";
import { NearAccountFlow } from "./near-account-flow";
import { NearNameInput } from "./near-name-input";
import { CardLine, SendCard } from "./send-card";

type Outcome = { kind: "registered"; txHash: string } | Exclude<NearNameFailure, { kind: "form" }>;

function getRegisterLabel(accountId: string, hasName: boolean, hasEnoughBalance: boolean) {
  if (!hasEnoughBalance) return "Not enough NEAR";
  return hasName ? `Register ${accountId}` : "Register name";
}

export function NearNameFlow({
  chain,
  balances,
  onBack,
  onExit,
}: {
  chain: Chain;
  balances: BalanceDetails[];
  onBack: () => void;
  onExit: () => void;
}) {
  const { swapKit, refreshBalances, canSwitchKeystoreDerivation } = useSwapKit();
  const id = useId();
  const [input, setInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedName, setSubmittedName] = useState("");
  const [isSigning, setIsSigning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [isUsingName, setIsUsingName] = useState(false);

  const initialBalance = getNearNameInitialBalance();
  const initialBalanceText = formatTokenAmountWithTicker(initialBalance);
  const gasBalance = balances.find(({ balance }) => balance.isGasAsset)?.balance;
  const requiredBalance = getNearNameRequiredBalance();
  const requiredBalanceText = formatTokenAmountWithTicker(requiredBalance);
  const hasEnoughBalance = !gasBalance || gasBalance.gte(requiredBalance);
  const label = normalizeNearName(input);
  const accountId = `${label || "name"}.near`;
  const issue = getNearNameIssue(label);

  const register = async () => {
    if (!(swapKit?.getAddress(Chain.Near) && label) || issue || isSigning || !hasEnoughBalance) return;

    setSubmittedName(accountId);
    setFormError(null);
    setIsSigning(true);
    addSentryBreadcrumb("Registering .near name", "transaction", { chain });

    try {
      const txHash = await swapKit.near.nearNames.register({ initialBalance, name: label });
      setOutcome({ kind: "registered", txHash });
      void refreshBalances();
    } catch (error) {
      const failure = getNearNameFailure(error, accountId);
      if (failure.kind === "form") {
        setFormError(failure.message);
      } else {
        if (failure.kind === "failed") {
          captureWidgetError(error, {
            category: "transaction",
            tags: { chain, errorKey: getErrorKey(error) ?? "unknown", stage: "near_name_register" },
          });
        }
        setOutcome(failure);
      }
    } finally {
      setIsSigning(false);
    }
  };

  const retry = () => {
    setOutcome(null);
    setFormError(null);
  };

  if (outcome?.kind === "registered" && isUsingName) {
    return <NearAccountFlow initialName={submittedName} onBack={() => setIsUsingName(false)} onExit={onExit} />;
  }

  if (outcome?.kind === "registered") {
    const canUseName = canSwitchKeystoreDerivation(Chain.Near);

    return (
      <DrawerScreen
        footer={
          <>
            {canUseName && (
              <Button autoFocus onClick={() => setIsUsingName(true)} size="block" variant="primary">
                <span className="sk-ui-truncate">{`Use ${submittedName}`}</span>
              </Button>
            )}
            <Button
              onClick={onExit}
              size={canUseName ? "block-sm" : "block"}
              variant={canUseName ? "ghost-strong" : "primary"}>
              Done
            </Button>
          </>
        }
        title="Name registered">
        <StatusMessage
          icon={Check}
          text={`It's a new account with ${initialBalanceText}, controlled by the same key as this wallet. Your current account doesn't change.`}
          title={`${submittedName} is yours`}
          tone="success"
        />
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center">
          <CopyAddressButton address={submittedName} variant="full" />
        </div>
        <SendCard>
          <CardLine label="Transaction" value={<TxHashLink chain={chain} txHash={outcome.txHash} />} />
        </SendCard>
      </DrawerScreen>
    );
  }

  if (outcome) {
    const isCancelled = outcome.kind === "cancelled";

    return (
      <DrawerScreen
        footer={
          <>
            <Button onClick={retry} size="block" variant="primary">
              Try again
            </Button>
            <Button onClick={onExit} size="block-sm" variant="ghost-strong">
              Back to NEAR
            </Button>
          </>
        }
        title={isCancelled ? "Cancelled" : "Not registered"}>
        {isCancelled ? (
          <StatusMessage
            icon={X}
            text="Nothing was registered and no NEAR left your wallet."
            title="Cancelled in your wallet"
            tone="muted"
          />
        ) : (
          <StatusMessage icon={CircleAlert} text={outcome.text} title={outcome.title} tone="error" />
        )}
        {outcome.kind === "failed" && outcome.txHash && (
          <SendCard>
            <CardLine label="Transaction" value={<TxHashLink chain={chain} txHash={outcome.txHash} />} />
          </SendCard>
        )}
      </DrawerScreen>
    );
  }

  if (isSigning) {
    return (
      <DrawerScreen
        footer={
          <Button className="sk-ui-text-foreground" disabled size="block" variant="secondary">
            <Loader2 className="sk-ui-size-4 sk-ui-animate-spin" />
            Waiting for confirmation…
          </Button>
        }
        title="Confirm in your wallet">
        <StatusMessage
          icon={ShieldCheck}
          text={`Approve the transaction to create ${submittedName} with ${initialBalanceText}. We’ll check that the account was created.`}
          title="Check your wallet"
          tone="info"
        />
      </DrawerScreen>
    );
  }

  return (
    <DrawerScreen
      footer={
        <Button
          disabled={!label || !!issue || !hasEnoughBalance}
          onClick={() => void register()}
          size="block"
          variant="primary">
          <span className="sk-ui-truncate">{getRegisterLabel(accountId, !!label && !issue, hasEnoughBalance)}</span>
        </Button>
      }
      onBack={onBack}
      title="Register .near name">
      <form
        className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          void register();
        }}>
        <label className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" htmlFor={id}>
          Name
        </label>
        <NearNameInput
          autoFocus
          help={label ? `You’ll get ${accountId}` : "Lowercase letters and numbers, separated by - or _."}
          id={id}
          issue={issue}
          onChange={(value) => {
            setInput(value);
            setFormError(null);
          }}
          value={input}
        />
      </form>

      <RowGroup>
        <Row extra={initialBalanceText} value="Moves to the new account" />
        <Row extra={`~${requiredBalanceText}`} value="Needed in your wallet" />
        {gasBalance && <Row extra={formatTokenAmountWithTicker(gasBalance)} value="Your balance" />}
      </RowGroup>

      {formError && <FormNotice tone="error">{formError}</FormNotice>}

      {hasEnoughBalance ? (
        <FormNotice tone="warning">
          {`This creates a new account, ${accountId}, with ${initialBalanceText} from your wallet. It's controlled by the same key as this wallet. NEAR holds up to ~${requiredBalanceText} for the network fee while registering and refunds what isn't used.`}
        </FormNotice>
      ) : (
        <FormNotice tone="error">{getNearNameInsufficientMessage()}</FormNotice>
      )}
    </DrawerScreen>
  );
}
