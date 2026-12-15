import type { Chain } from "@swapkit/helpers";
import { useEffect, useRef } from "react";
import { emitHostEvent, getTransactionStatusChanges, toTxStatusDetail, useHostElement } from "../lib/host-events";
import { type TransactionRecord, useTransactionHistoryStore } from "../stores/transaction-history-store";
import { useSwapKit } from "../swapkit-context";

export function useHostEventsBridge() {
  const host = useHostElement();
  const { connectedWallets } = useSwapKit();
  const chainsKey = [...connectedWallets.keys()].sort().join(",");
  const lastChainsKey = useRef("");

  useEffect(() => {
    if (!host || chainsKey === lastChainsKey.current) return;
    lastChainsKey.current = chainsKey;
    const chains = chainsKey ? (chainsKey.split(",") as Chain[]) : [];
    emitHostEvent(host, chains.length ? "sk:wallet-connected" : "sk:wallet-disconnected", { chains });
  }, [host, chainsKey]);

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
