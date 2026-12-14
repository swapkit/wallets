import type { LimitOrder } from "@swapkit/helpers";

export type LimitOrderCursors = Record<string, string | null | undefined>;

// `floors` holds, per still-paging address, the `createdAt` of the last row loaded; cursors are opaque.
export type LimitOrderFloors = Record<string, string | null>;

export type LimitOrderPage = { orders: LimitOrder[]; cursors: LimitOrderCursors; floors: LimitOrderFloors };

function toTime(value: string) {
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

export function getWatermark(floors: LimitOrderFloors | undefined) {
  let watermark: string | undefined;
  for (const floor of Object.values(floors ?? {})) {
    if (!floor) continue;
    if (watermark === undefined || toTime(floor) > toTime(watermark)) watermark = floor;
  }
  return watermark;
}

export function mergeOrderPages(pages: readonly LimitOrderPage[]) {
  const byId = new Map<string, LimitOrder>();
  for (const page of pages) {
    for (const order of page.orders) {
      const existing = byId.get(order.orderId);
      if (!existing || toTime(order.updatedAt) >= toTime(existing.updatedAt)) byId.set(order.orderId, order);
    }
  }

  const watermark = getWatermark(pages.at(-1)?.floors);
  const floor = watermark === undefined ? undefined : toTime(watermark);
  const orders = [...byId.values()]
    .filter((order) => floor === undefined || toTime(order.createdAt) >= floor)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt) || a.orderId.localeCompare(b.orderId));

  return { orders, watermark };
}
