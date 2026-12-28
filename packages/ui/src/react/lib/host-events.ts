import type { Chain, ChainId } from "@swapkit/helpers";
import { createContext, useContext } from "react";
import type { TransactionRecord, TransactionStatus, TransactionType } from "../stores/transaction-history-store";
import type { BalanceDetails } from "../types";

export type SwapKitWidgetWalletEventDetail = { version: 1; chains: Chain[] };

export type SwapKitWidgetBalance = { chain: Chain; address: string; identifier: string; amount: string };

export type SwapKitWidgetBalancesEventDetail = { version: 1; balances: SwapKitWidgetBalance[] };

export type SwapKitWidgetQuoteStatus = "idle" | "loading" | "ready" | "error";

export type SwapKitWidgetQuoteEventDetail = {
  version: 1;
  status: SwapKitWidgetQuoteStatus;
  sellAsset?: string;
  buyAsset?: string;
  sellAmount?: string;
  expectedBuyAmount?: string;
};

export type SwapKitWidgetTxStatusEventDetail = {
  version: 1;
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  hash: string;
  chainId: ChainId;
  sellAsset?: string;
  buyAsset?: string;
  sellAmount?: string;
  buyAmount?: string;
};

export type SwapKitWidgetEventMap = {
  "sk:wallet-connected": SwapKitWidgetWalletEventDetail;
  "sk:wallet-disconnected": SwapKitWidgetWalletEventDetail;
  "sk:balances": SwapKitWidgetBalancesEventDetail;
  "sk:quote": SwapKitWidgetQuoteEventDetail;
  "sk:tx-status": SwapKitWidgetTxStatusEventDetail;
};

declare global {
  interface HTMLElementEventMap {
    "sk:wallet-connected": CustomEvent<SwapKitWidgetWalletEventDetail>;
    "sk:wallet-disconnected": CustomEvent<SwapKitWidgetWalletEventDetail>;
    "sk:balances": CustomEvent<SwapKitWidgetBalancesEventDetail>;
    "sk:quote": CustomEvent<SwapKitWidgetQuoteEventDetail>;
    "sk:tx-status": CustomEvent<SwapKitWidgetTxStatusEventDetail>;
  }
}

export const SwapKitHostElementContext = createContext<HTMLElement | null>(null);

export function useHostElement() {
  return useContext(SwapKitHostElementContext);
}

export function emitHostEvent<K extends keyof SwapKitWidgetEventMap>(
  host: HTMLElement | null,
  type: K,
  detail: Omit<SwapKitWidgetEventMap[K], "version">,
) {
  host?.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: { ...detail, version: 1 } }));
}

export function getTransactionStatusChanges(previous: TransactionRecord[] | null, next: TransactionRecord[]) {
  if (!previous) return next.filter((tx) => tx.status === "pending");

  const previousStatuses = new Map<string, TransactionStatus>();
  for (const tx of previous) {
    if (!previousStatuses.has(tx.id)) previousStatuses.set(tx.id, tx.status);
  }

  return next.filter((tx) => {
    const previousStatus = previousStatuses.get(tx.id);
    return previousStatus === undefined ? tx.status === "pending" : previousStatus !== tx.status;
  });
}

export function toTxStatusDetail({
  buyAmount,
  buyAsset,
  chainId,
  hash,
  id,
  sellAmount,
  sellAsset,
  status,
  type,
}: TransactionRecord): Omit<SwapKitWidgetTxStatusEventDetail, "version"> {
  return { buyAmount, buyAsset, chainId, hash, id, sellAmount, sellAsset, status, type };
}

export function toBalances(balancesByChain: Map<Chain, BalanceDetails[]>): SwapKitWidgetBalance[] {
  return [...balancesByChain.values()]
    .flat()
    .map(({ balance, chain, identifier, wallet }) => ({
      address: wallet.address,
      amount: balance.getValue("string"),
      chain,
      identifier,
    }))
    .sort((a, b) => a.chain.localeCompare(b.chain) || a.identifier.localeCompare(b.identifier));
}
