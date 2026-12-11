import type { TransactionStatus, TransactionType } from "../../stores/transaction-history-store";
import {
  ACTIVE_LIMIT_ORDER_STATUSES,
  FILTERABLE_LIMIT_ORDER_STATUSES,
  type FilterableLimitOrderStatus,
} from "./status";

export type ActivityType = "limit" | TransactionType;

export const ACTIVITY_TYPES = ["limit", "swap", "approval"] as const satisfies readonly ActivityType[];

export const DEFAULT_ACTIVITY_TYPES: readonly ActivityType[] = ["limit"];
export const DEFAULT_ACTIVITY_STATUSES: readonly FilterableLimitOrderStatus[] = ACTIVE_LIMIT_ORDER_STATUSES;

// Local swap records only know three states, so each one stands in for the order statuses it overlaps.
const TRANSACTION_STATUS_MATCHES: Record<TransactionStatus, readonly FilterableLimitOrderStatus[]> = {
  completed: ["FILLED"],
  failed: ["FAILED"],
  pending: ACTIVE_LIMIT_ORDER_STATUSES,
};

export function resolveActivityTypes(selected: readonly ActivityType[]) {
  return selected.length === 0 ? [...ACTIVITY_TYPES] : ACTIVITY_TYPES.filter((type) => selected.includes(type));
}

export function resolveActivityStatuses(selected: readonly FilterableLimitOrderStatus[]) {
  return selected.length === 0
    ? [...FILTERABLE_LIMIT_ORDER_STATUSES]
    : FILTERABLE_LIMIT_ORDER_STATUSES.filter((status) => selected.includes(status));
}

export function matchesOrderStatus(status: string, statuses: readonly FilterableLimitOrderStatus[]) {
  return (statuses as readonly string[]).includes(status);
}

export function matchesTransactionStatus(status: TransactionStatus, statuses: readonly FilterableLimitOrderStatus[]) {
  return TRANSACTION_STATUS_MATCHES[status].some((match) => statuses.includes(match));
}
