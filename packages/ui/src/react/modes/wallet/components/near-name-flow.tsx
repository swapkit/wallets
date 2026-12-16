"use client";

import { Chain } from "@swapkit/helpers";
import { Check, CircleAlert, Loader2, ShieldCheck, X } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "../../../../lib/utils";
import { TxHashLink } from "../../../components/simple/tx-hash-link";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { getErrorKey } from "../../../lib/api-errors";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";
import { addSentryBreadcrumb, captureWidgetError } from "../../../sentry";
import { useSwapKit } from "../../../swapkit-context";
import type { BalanceDetails } from "../../../types";
import {
  getNearNameFailure,
  getNearNameInitialBalance,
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
import { CardLine, SendCard } from "./send-card";

type Outcome = { kind: "registered"; txHash: string } | Exclude<NearNameFailure, { kind: "form" }>;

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
    const sender = swapKit?.getAddress(Chain.Near);
    if (!(swapKit && sender && label) || issue || isSigning || !hasEnoughBalance) return;

    const registeredName = `${label}.near`;
    setSubmittedName(registeredName);
    setFormError(null);
    setIsSigning(true);
    addSentryBreadcrumb("Registering .near name", "transaction", { chain });

    try {
      const txHash = await swapKit.near.nearNames.register({ initialBalance, name: label });
      setOutcome({ kind: "registered", txHash });
      void refreshBalances();
    } catch (error) {
      const failure = getNearNameFailure(error, registeredName);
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
    return (
      <DrawerScreen
        footer={
          <>
            {canSwitchKeystoreDerivation(Chain.Near) && (
              <Button autoFocus onClick={() => setIsUsingName(true)} size="block" variant="primary">
                {`Use ${submittedName} in this wallet`}
              </Button>
            )}
            <Button
              onClick={onExit}
              size={canSwitchKeystoreDerivation(Chain.Near) ? "block-sm" : "block"}
              variant={canSwitchKeystoreDerivation(Chain.Near) ? "ghost-strong" : "primary"}>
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
          {!hasEnoughBalance ? "Not enough NEAR" : label && !issue ? `Register ${accountId}` : "Register name"}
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
        <div className="sk-ui-relative">
          <Input
            aria-describedby={`${id}-help`}
            aria-invalid={issue !== null}
            autoCapitalize="none"
            autoComplete="off"
            autoFocus
            className={cn("sk-ui-h-11 sk-ui-pr-14 sk-ui-font-mono", issue && "sk-ui-border-error-foreground")}
            id={id}
            onChange={(event) => {
              setInput(event.target.value.toLowerCase());
              setFormError(null);
            }}
            placeholder="name"
            spellCheck={false}
            value={input}
            variant="filled"
          />
          <span className="sk-ui-pointer-events-none sk-ui-absolute sk-ui-inset-y-0 sk-ui-right-3 sk-ui-flex sk-ui-items-center sk-ui-font-mono sk-ui-text-muted-foreground sk-ui-text-sm">
            .near
          </span>
        </div>
        {issue ? (
          <span className="sk-ui-text-error-foreground sk-ui-text-xs" id={`${id}-help`} role="alert">
            {issue}
          </span>
        ) : (
          <span className="sk-ui-break-all sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" id={`${id}-help`}>
            {label ? `You’ll get ${accountId}` : "Lowercase letters and numbers, separated by - or _."}
          </span>
        )}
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
        <FormNotice tone="error">
          {`You need about ${requiredBalanceText} available. NEAR holds the maximum network fee upfront and refunds what isn't used.`}
        </FormNotice>
      )}
    </DrawerScreen>
  );
}
