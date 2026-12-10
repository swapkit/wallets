"use client";

import { type Chain, type EVMChain, EVMChains, type LimitOrderQuoteRoute } from "@swapkit/helpers";
import { BanIcon, InfoIcon, PauseCircleIcon, RefreshCwIcon, WalletIcon } from "lucide-react";
import { match, P } from "ts-pattern";
import { LimitNotice } from "../../../components/simple/limit-notice";
import { getChainName } from "../../../lib/chain-catalog";
import type { LimitDirection } from "../../../lib/limit-orders/price";
import { LIMIT_QUOTE_ERROR_KEYS } from "../hooks/use-limit-order-quote";

type LimitWarning = NonNullable<LimitOrderQuoteRoute["warnings"]>[number];

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function getSigningHint(sellChain: Chain | undefined) {
  if (!sellChain || EVMChains.includes(sellChain as EVMChain)) {
    return "Connect a wallet that can sign typed messages, or try another pair.";
  }
  const name = getChainName(sellChain);
  return `Connect a wallet that can sign ${name} transactions, or try another pair.`;
}

function QuoteWarnings({ warnings }: { warnings: LimitWarning[] }) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
      {warnings.map((warning) => (
        <LimitNotice
          body={warning.tooltip}
          icon={InfoIcon}
          key={`${warning.code}:${warning.display}`}
          title={capitalize(warning.display)}
          tone="neutral"
        />
      ))}
    </div>
  );
}

function UnsupportedAssetsLine({ tickers }: { tickers: string[] }) {
  const verb = tickers.length === 1 ? "is" : "are";
  return (
    <div className="sk-ui-ml-1 sk-ui-flex sk-ui-items-start sk-ui-gap-2">
      <BanIcon className="sk-ui-mt-px sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-error-foreground" />
      <span className="sk-ui-text-muted-foreground sk-ui-text-xs">
        {tickers.join(", ")} {verb} not available for limit orders. Pick a different pair.
      </span>
    </div>
  );
}

export function LimitNoticeSlot({
  buyTicker,
  direction,
  errorKey,
  isUnsupportedPair,
  newQuoteAmount,
  quoteTicker,
  requoteNotice,
  sellChain,
  sellTicker,
  unsupportedTickers,
  warnings,
}: {
  buyTicker: string;
  direction: LimitDirection;
  errorKey: string | undefined;
  isUnsupportedPair: boolean;
  newQuoteAmount: string;
  quoteTicker: string;
  requoteNotice: { previousAmount: string } | null;
  sellChain: Chain | undefined;
  sellTicker: string;
  unsupportedTickers: string[];
  warnings: LimitWarning[];
}) {
  const pairLabel = `${sellTicker} → ${buyTicker}`;

  return match({ errorKey, isUnsupportedPair, requoteNotice, unsupportedTickers })
    .with({ unsupportedTickers: P.when((tickers) => tickers.length > 0) }, ({ unsupportedTickers: tickers }) => (
      <UnsupportedAssetsLine tickers={tickers} />
    ))
    .with({ requoteNotice: P.nonNullable }, ({ requoteNotice: { previousAmount } }) => (
      <LimitNotice
        body={
          <>
            {direction === "sell" ? "You'll receive " : "You'll pay "}
            <span className="sk-ui-font-medium sk-ui-text-foreground">
              {newQuoteAmount} {quoteTicker}
            </span>{" "}
            instead of {previousAmount}. Review, then sign.
          </>
        }
        icon={RefreshCwIcon}
        title="Price updated before signing."
        tone="neutral"
      />
    ))
    .with({ isUnsupportedPair: true }, () => (
      <LimitNotice
        body="Pick a different pair, or swap this pair instead."
        icon={BanIcon}
        title={`Limit orders aren't available for ${pairLabel}.`}
        tone="error"
      />
    ))
    .with({ errorKey: LIMIT_QUOTE_ERROR_KEYS.actionUnavailable }, () => (
      <LimitNotice
        body="Try again later, or swap this pair instead."
        icon={PauseCircleIcon}
        title={`Limit orders are paused for ${pairLabel} right now.`}
        tone="warning"
      />
    ))
    .with({ errorKey: LIMIT_QUOTE_ERROR_KEYS.noSignableProvider }, () => (
      <LimitNotice
        body={getSigningHint(sellChain)}
        icon={WalletIcon}
        title={`Your wallet can't place limit orders for ${sellTicker}.`}
        tone="error"
      />
    ))
    .otherwise(() => (warnings.length > 0 ? <QuoteWarnings warnings={warnings} /> : null));
}
