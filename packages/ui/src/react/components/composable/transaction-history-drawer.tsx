"use client";

import { AssetValue, type LimitOrder } from "@swapkit/helpers";
import {
  ArrowDownUp,
  ArrowRight,
  ExternalLink,
  History,
  Inbox,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Timer,
  Trash2,
  TrendingUp,
  Wallet2,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFirstLoad } from "../../hooks/use-first-load";
import { useLimitOrderOwnerAddresses } from "../../hooks/use-limit-order-owner-addresses";
import { useLimitOrders, useOrderPrices } from "../../hooks/use-limit-orders";
import { showModal, useModal } from "../../hooks/use-modal";
import { isRateLimited } from "../../lib/api-errors";
import { formatDuration } from "../../lib/format-duration";
import {
  type ActivityType,
  matchesOrderStatus,
  matchesTransactionStatus,
  resolveActivityStatuses,
  resolveActivityTypes,
} from "../../lib/limit-orders/activity-filters";
import {
  FILTERABLE_LIMIT_ORDER_STATUSES,
  type FilterableLimitOrderStatus,
  LIMIT_ORDER_STATUS_META,
} from "../../lib/limit-orders/status";
import { truncateMiddle } from "../../lib/truncate";
import { type TransactionRecord, useTransactionHistory } from "../../stores/transaction-history-store";
import { AssetIcon } from "../simple/asset-icon";
import { LimitNotice } from "../simple/limit-notice";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { SwapKitLoader } from "../ui/swapkit-loader";
import { useOpenLimitForm, useWidgetModes } from "../widget-modes-context";
import { ActivityEmptyState, ActivityRow, getRelativeTime, StatusIcon } from "./activity-parts";
import { FilterDropdown, type FilterOption } from "./filter-dropdown";
import { LimitOrderDetail } from "./limit-order-detail";
import { LimitOrderItem } from "./limit-order-item";

export function showTransactionHistoryDrawer() {
  return showModal(<TransactionHistoryDrawer />);
}

const CLOCK_TICK_MS = 30_000;
const COUNTDOWN_TICK_MS = 1_000;
const NO_ORDERS: LimitOrder[] = [];

const TYPE_OPTIONS: readonly FilterOption<ActivityType>[] = [
  { icon: TrendingUp, label: "Limit", value: "limit" },
  { icon: ArrowDownUp, label: "Swap", value: "swap" },
  { icon: Lock, label: "Approval", value: "approval" },
];

const STATUS_OPTIONS: readonly FilterOption<FilterableLimitOrderStatus>[] = FILTERABLE_LIMIT_ORDER_STATUSES.map(
  (status) => {
    const meta = LIMIT_ORDER_STATUS_META[status];
    return { icon: meta.icon, iconClass: meta.textClass, label: meta.label, value: status };
  },
);

type ActivityEntry =
  | { kind: "order"; order: LimitOrder; time: number }
  | { kind: "swap"; transaction: TransactionRecord; time: number };

function formatAmount(amount: string | undefined, asset: string | undefined) {
  if (!amount || !asset) return null;
  try {
    const assetValue = AssetValue.from({ asset, value: amount });
    return assetValue.toSignificant(6);
  } catch {
    return amount;
  }
}

function TimeLeft({ estimatedCompletionAt }: { estimatedCompletionAt: number }) {
  const now = useNow(COUNTDOWN_TICK_MS);
  const timeLeft = formatDuration((estimatedCompletionAt - now) / 1000);

  return (
    <span className="sk-ui-text-muted-foreground sk-ui-text-xs">
      {timeLeft ? `Time left: ${timeLeft}` : "Checking for updates…"}
    </span>
  );
}

function TransactionItem({ transaction }: { transaction: TransactionRecord }) {
  const handleClick = useCallback(() => {
    const url = `https://track.swapkit.dev/?hash=${transaction.hash}&chainId=${transaction.chainId}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, [transaction.hash, transaction.chainId]);

  const sellTicker = transaction.sellAsset ? AssetValue.from({ asset: transaction.sellAsset }).ticker : null;
  const buyTicker = transaction.buyAsset ? AssetValue.from({ asset: transaction.buyAsset }).ticker : null;
  const sellAmount = formatAmount(transaction.sellAmount, transaction.sellAsset);
  const buyAmount = formatAmount(transaction.buyAmount, transaction.buyAsset);

  return (
    <ActivityRow icon={<StatusIcon status={transaction.status} />} onClick={handleClick}>
      <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-gap-1.5">
        <div className="sk-ui-flex sk-ui-items-start sk-ui-justify-between sk-ui-gap-2">
          <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-wrap sk-ui-items-center sk-ui-gap-x-2 sk-ui-gap-y-1">
            <span className="sk-ui-font-medium sk-ui-text-sm sk-ui-capitalize">{transaction.type}</span>
            <span className="sk-ui-text-muted-foreground sk-ui-text-xs">{getRelativeTime(transaction.timestamp)}</span>
            {transaction.shieldedDeliveryHash ? (
              <span className="sk-ui-flex sk-ui-items-center sk-ui-gap-1 sk-ui-rounded-full sk-ui-bg-[#00C3FF]/10 sk-ui-px-2 sk-ui-py-0.5 sk-ui-font-medium sk-ui-text-[#00A3D4] sk-ui-text-xs">
                <ShieldCheck className="sk-ui-size-3" />
                Shielded
              </span>
            ) : null}
          </div>

          <span className="sk-ui-flex sk-ui-shrink-0 sk-ui-items-center sk-ui-gap-1 sk-ui-font-mono sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-5">
            {truncateMiddle(transaction.hash)}
            <ExternalLink className="sk-ui-size-3.5 sk-ui-shrink-0 sm:sk-ui-opacity-0 sm:sk-ui-transition-opacity sm:group-hover:sk-ui-opacity-100" />
          </span>
        </div>

        {transaction.sellAsset && (
          <div className="sk-ui-flex sk-ui-flex-wrap sk-ui-items-center sk-ui-gap-x-1.5 sk-ui-gap-y-1">
            <span className="sk-ui-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-whitespace-nowrap">
              <AssetIcon asset={transaction.sellAsset} className="sk-ui-size-5" />
              <span className="sk-ui-text-sm">
                {sellAmount && <span className="sk-ui-text-muted-foreground">{sellAmount} </span>}
                {sellTicker}
              </span>
            </span>

            {transaction.buyAsset && (
              <span className="sk-ui-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-whitespace-nowrap">
                <ArrowRight className="sk-ui-mx-0.5 sk-ui-size-3 sk-ui-shrink-0 sk-ui-text-muted-foreground" />
                <AssetIcon asset={transaction.buyAsset} className="sk-ui-size-5" />
                <span className="sk-ui-text-sm">
                  {buyAmount && <span className="sk-ui-text-muted-foreground">{buyAmount} </span>}
                  {buyTicker}
                </span>
              </span>
            )}
          </div>
        )}

        {transaction.type === "swap" &&
        transaction.status === "pending" &&
        transaction.estimatedCompletionAt !== undefined ? (
          <TimeLeft estimatedCompletionAt={transaction.estimatedCompletionAt} />
        ) : null}
      </div>
    </ActivityRow>
  );
}

function useClearHistoryConfirm(clearHistory: () => void) {
  const [showConfirm, setShowConfirm] = useState(false);

  const handleClearHistory = useCallback(() => {
    if (showConfirm) {
      clearHistory();
      setShowConfirm(false);
    } else {
      setShowConfirm(true);
      setTimeout(() => setShowConfirm(false), 3000);
    }
  }, [showConfirm, clearHistory]);

  return { handleClearHistory, showConfirm };
}

function ClearHistoryButton({ onClick, showConfirm }: { onClick: () => void; showConfirm: boolean }) {
  return (
    <button
      className={`sk-ui-flex sk-ui-w-full sk-ui-items-center sk-ui-justify-center sk-ui-gap-2 sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-p-3 sk-ui-text-sm sk-ui-font-medium sk-ui-transition-colors ${
        showConfirm
          ? "sk-ui-border-error-foreground/40 sk-ui-bg-error sk-ui-text-error-foreground hover:sk-ui-bg-error-foreground/25"
          : "sk-ui-bg-card hover:sk-ui-bg-bg-hover"
      }`}
      onClick={onClick}
      type="button">
      <Trash2 className="sk-ui-size-4" />
      {showConfirm ? "Click again to confirm" : "Clear History"}
    </button>
  );
}

function SwapHistoryContent() {
  const { transactions, clearHistory } = useTransactionHistory();
  const { handleClearHistory, showConfirm } = useClearHistoryConfirm(clearHistory);

  const sortedTransactions = useMemo(() => {
    return [...transactions].sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions]);

  return (
    <>
      <SheetHeader>
        <SheetTitle>Transaction History</SheetTitle>
        <SheetDescription>
          {transactions.length === 0
            ? "No transactions yet"
            : `${transactions.length} transaction${transactions.length !== 1 ? "s" : ""}`}
        </SheetDescription>
      </SheetHeader>

      <div className="sk-ui--mr-4 sk-ui-mt-4 sk-ui-flex sk-ui-w-auto sk-ui-flex-1 sk-ui-flex-col sk-ui-gap-3 sk-ui-overflow-y-auto sk-ui-pr-4">
        {sortedTransactions.length > 0 ? (
          sortedTransactions.map((tx) => <TransactionItem key={tx.id} transaction={tx} />)
        ) : (
          <ActivityEmptyState
            description="Your swap and approval transactions will appear here"
            icon={History}
            title="No transactions yet"
          />
        )}
      </div>

      {transactions.length > 0 && <ClearHistoryButton onClick={handleClearHistory} showConfirm={showConfirm} />}
    </>
  );
}

function useNow(tickMs = CLOCK_TICK_MS) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);

  return now;
}

function ActivityEmpty({ hasMore, hasOwner, onlyLimit }: { hasMore: boolean; hasOwner: boolean; onlyLimit: boolean }) {
  if (!hasOwner && onlyLimit) {
    return <ActivityEmptyState icon={Wallet2} title="Connect a wallet to see your limit orders" />;
  }
  return (
    <ActivityEmptyState
      icon={Inbox}
      title={hasMore ? "No matches in your latest orders" : "Nothing matches these filters yet"}
    />
  );
}

function getCountLabel(onlyLimit: boolean, count: number, hasMore: boolean) {
  const noun = onlyLimit ? "order" : "item";
  return `${count}${hasMore ? "+" : ""} ${noun}${count === 1 && !hasMore ? "" : "s"}`;
}

function OrdersErrorNotice({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isRateLimited(error)) {
    return (
      <LimitNotice
        body="Too many requests right now. Your orders will refresh by themselves in a moment."
        icon={Timer}
        title="Orders are busy"
        tone="neutral"
      />
    );
  }

  return (
    <LimitNotice
      body={
        <>
          Something went wrong while loading them.{" "}
          <button
            className="sk-ui-cursor-pointer sk-ui-font-medium sk-ui-text-foreground sk-ui-underline-offset-2 hover:sk-ui-underline"
            onClick={onRetry}
            type="button">
            Try again
          </button>
        </>
      }
      icon={RefreshCw}
      title="Couldn't load your orders"
      tone="error"
    />
  );
}

function usePlaceNewOrder(onClose: () => void) {
  const openLimitForm = useOpenLimitForm();

  return useCallback(
    (order: LimitOrder) => {
      openLimitForm({ buyAsset: order.buyAsset, sellAsset: order.sellAsset });
      onClose();
    },
    [onClose, openLimitForm],
  );
}

function ActivityContent({ onClose }: { onClose: () => void }) {
  const [selectedOrder, setSelectedOrder] = useState<{ orderId: string; placeholder?: LimitOrder } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listScrollTop = useRef(0);
  const now = useNow();
  const {
    activityStatuses: selectedStatuses,
    activityTypes: selectedTypes,
    clearHistory,
    setActivityStatuses: setSelectedStatuses,
    setActivityTypes: setSelectedTypes,
    transactions,
  } = useTransactionHistory();
  const { handleClearHistory, showConfirm } = useClearHistoryConfirm(clearHistory);
  const { addresses } = useLimitOrderOwnerAddresses();
  const isListVisible = selectedOrder === null;
  const types = resolveActivityTypes(selectedTypes);
  const statuses = resolveActivityStatuses(selectedStatuses);
  const showOrders = types.includes("limit");
  const onlyLimit = showOrders && types.length === 1;
  const list = useLimitOrders({ enabled: isListVisible && showOrders });
  const orders = showOrders ? list.orders.filter((order) => matchesOrderStatus(order.status, statuses)) : NO_ORDERS;
  const hasOwner = addresses.length > 0;
  const { getPrices, isPriceLoading } = useOrderPrices(list.orders);
  const handlePlaceNewOrder = usePlaceNewOrder(onClose);

  const handleOpenOrder = useCallback(
    (orderId: string) => {
      listScrollTop.current = listRef.current?.scrollTop ?? 0;
      setSelectedOrder({ orderId, placeholder: list.orders.find((order) => order.orderId === orderId) });
    },
    [list.orders],
  );

  const handleBack = useCallback(() => setSelectedOrder(null), []);

  useLayoutEffect(() => {
    if (isListVisible && listRef.current) listRef.current.scrollTop = listScrollTop.current;
  }, [isListVisible]);

  const watermark = showOrders && list.watermark ? Date.parse(list.watermark) : null;
  const swapEntries: ActivityEntry[] = transactions
    .filter((tx) => types.includes(tx.type) && matchesTransactionStatus(tx.status, statuses))
    .filter((tx) => watermark === null || Number.isNaN(watermark) || tx.timestamp >= watermark)
    .map((transaction) => ({ kind: "swap", time: transaction.timestamp, transaction }));
  const orderEntries: ActivityEntry[] = orders.map((order) => ({
    kind: "order",
    order,
    time: Date.parse(order.createdAt) || 0,
  }));
  const entries = [...orderEntries, ...swapEntries].sort((a, b) => b.time - a.time);

  const hasMore = showOrders && Boolean(list.hasMore);
  const isOrdersLoading = showOrders && hasOwner && list.isLoading;
  const isFirstLoad = useFirstLoad("orders", isOrdersLoading);
  const showError = showOrders && hasOwner && Boolean(list.error) && !list.isFetching;
  const showClearHistory = types.some((type) => type !== "limit") && transactions.length > 0;

  if (selectedOrder) {
    return (
      <LimitOrderDetail
        now={now}
        onBack={handleBack}
        onPlaceNewOrder={handlePlaceNewOrder}
        orderId={selectedOrder.orderId}
        placeholder={selectedOrder.placeholder}
      />
    );
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>Activity</SheetTitle>
        <SheetDescription>
          {isFirstLoad || (showOrders && hasOwner && !list.hasData)
            ? "\u00A0"
            : getCountLabel(onlyLimit, entries.length, hasMore)}
        </SheetDescription>
      </SheetHeader>

      <div className="sk-ui-mt-4 sk-ui-flex sk-ui-items-center sk-ui-gap-2">
        <FilterDropdown
          contentClassName="sk-ui-w-[220px]"
          label="Type"
          onChange={setSelectedTypes}
          options={TYPE_OPTIONS}
          selected={selectedTypes}
          title="Filter type"
        />
        <FilterDropdown
          contentClassName="sk-ui-w-[280px]"
          label="Status"
          onChange={setSelectedStatuses}
          options={STATUS_OPTIONS}
          selected={selectedStatuses}
          title="Filter status"
        />
      </div>

      <div
        className="sk-ui--mr-4 sk-ui-mt-4 sk-ui-flex sk-ui-w-auto sk-ui-flex-1 sk-ui-flex-col sk-ui-gap-3 sk-ui-overflow-y-auto sk-ui-pr-4"
        ref={listRef}>
        {showError ? <OrdersErrorNotice error={list.error} onRetry={() => void list.refetch()} /> : null}

        {isFirstLoad ? (
          <SwapKitLoader className="sk-ui-min-h-0 sk-ui-flex-1 sk-ui-bg-transparent" />
        ) : (
          entries.map((entry) =>
            entry.kind === "order" ? (
              <LimitOrderItem
                isPriceLoading={isPriceLoading}
                key={`order-${entry.order.orderId}`}
                now={now}
                onSelect={handleOpenOrder}
                order={entry.order}
                price={getPrices(entry.order)}
              />
            ) : (
              <TransactionItem key={`swap-${entry.transaction.id}`} transaction={entry.transaction} />
            ),
          )
        )}

        {entries.length === 0 && !isOrdersLoading && !showError ? (
          <ActivityEmpty hasMore={hasMore} hasOwner={hasOwner} onlyLimit={onlyLimit} />
        ) : null}

        {hasMore && !isOrdersLoading ? (
          <button
            className="sk-ui-flex sk-ui-w-full sk-ui-cursor-pointer sk-ui-items-center sk-ui-justify-center sk-ui-gap-2 sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-bg-card sk-ui-p-3 sk-ui-font-medium sk-ui-text-muted-foreground sk-ui-text-sm sk-ui-transition-colors hover:sk-ui-bg-bg-hover disabled:sk-ui-cursor-default disabled:sk-ui-opacity-60"
            disabled={list.isFetchingMore}
            onClick={() => void list.fetchMore()}
            type="button">
            {list.isFetchingMore ? <Loader2 className="sk-ui-size-4 sk-ui-animate-spin" /> : null}
            Load more
          </button>
        ) : null}
      </div>

      {showClearHistory && !isFirstLoad && (
        <ClearHistoryButton onClick={handleClearHistory} showConfirm={showConfirm} />
      )}
    </>
  );
}

export function TransactionHistoryDrawer() {
  const modal = useModal();
  const hasLimitMode = useWidgetModes().includes("limit");

  return (
    <Sheet {...modal}>
      <SheetContent className="sk-ui-flex sk-ui-flex-col">
        {hasLimitMode ? (
          <ActivityContent onClose={() => modal.resolve({ confirmed: false })} />
        ) : (
          <SwapHistoryContent />
        )}
      </SheetContent>
    </Sheet>
  );
}
