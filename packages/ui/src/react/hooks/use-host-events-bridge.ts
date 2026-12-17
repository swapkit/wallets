import type { Chain, QuoteResponseRoute } from "@swapkit/helpers";
import { useEffect, useRef } from "react";
import {
  emitHostEvent,
  getTransactionStatusChanges,
  type SwapKitWidgetQuoteStatus,
  toBalances,
  toTxStatusDetail,
  useHostElement,
} from "../lib/host-events";
import { type TransactionRecord, useTransactionHistoryStore } from "../stores/transaction-history-store";
import { useSwapKit } from "../swapkit-context";

export function useHostEventsBridge() {
  const host = useHostElement();
  const { balancesByChain, connectedWallets } = useSwapKit();
  const chainsKey = [...connectedWallets.keys()].sort().join(",");
  const lastChainsKey = useRef("");
  const balances = toBalances(balancesByChain);
  const balancesKey = JSON.stringify(balances);
  const lastBalancesKey = useRef("[]");

  useEffect(() => {
    if (!host || chainsKey === lastChainsKey.current) return;
    lastChainsKey.current = chainsKey;
    const chains = chainsKey ? (chainsKey.split(",") as Chain[]) : [];
    emitHostEvent(host, chains.length ? "sk:wallet-connected" : "sk:wallet-disconnected", { chains });
  }, [host, chainsKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: balancesKey tracks the balances content
  useEffect(() => {
    if (!host || balancesKey === lastBalancesKey.current) return;
    lastBalancesKey.current = balancesKey;
    emitHostEvent(host, "sk:balances", { balances });
  }, [host, balancesKey]);

  useEffect(() => {
    if (!host) return;

    const emitChanges = (previous: TransactionRecord[] | null, next: TransactionRecord[]) => {
      for (const tx of getTransactionStatusChanges(previous, next)) {
        emitHostEvent(host, "sk:tx-status", toTxStatusDetail(tx));
      }
    };

    emitChanges(null, useTransactionHistoryStore.getState().transactions);
    return useTransactionHistoryStore.subscribe((state, previous) =>
      emitChanges(previous.transactions, state.transactions),
    );
  }, [host]);
}

export function useQuoteHostEvent({
  inputAsset,
  outputAsset,
  quoteStatus,
  route,
}: {
  inputAsset: string | null;
  outputAsset: string | null;
  quoteStatus: SwapKitWidgetQuoteStatus;
  route: QuoteResponseRoute | undefined;
}) {
  const host = useHostElement();
  const quoteRoute = quoteStatus === "ready" ? route : undefined;
  const sellAsset = quoteRoute?.sellAsset ?? (inputAsset || undefined);
  const buyAsset = quoteRoute?.buyAsset ?? (outputAsset || undefined);
  const sellAmount = quoteRoute?.sellAmount;
  const expectedBuyAmount = quoteRoute?.expectedBuyAmount;

  useEffect(() => {
    emitHostEvent(host, "sk:quote", { buyAsset, expectedBuyAmount, sellAmount, sellAsset, status: quoteStatus });
  }, [host, quoteStatus, sellAsset, buyAsset, sellAmount, expectedBuyAmount]);

  useEffect(() => () => emitHostEvent(host, "sk:quote", { status: "idle" }), [host]);
}
