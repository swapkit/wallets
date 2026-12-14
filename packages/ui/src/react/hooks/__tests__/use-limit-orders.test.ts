import { afterAll, describe, expect, spyOn, test } from "bun:test";

import { SwapKitApi } from "@swapkit/helpers/api";
import { makeOrder } from "../../lib/limit-orders/__tests__/fixtures";
import { fetchLimitOrderPage } from "../use-limit-orders";

const EVM = "0xmaker";
const BTC = "bc1qowner";

const responses: Record<string, Awaited<ReturnType<typeof SwapKitApi.getLimitOrders>>> = {
  [BTC]: { orders: [makeOrder({ createdAt: "2026-10-03T00:00:00.000Z", maker: BTC, orderId: "btc" })] },
  [EVM]: {
    nextCursor: "eyJ2IjoxfQ",
    orders: [
      makeOrder({ createdAt: "2026-10-06T00:00:00.000Z", orderId: "evm-new" }),
      makeOrder({ createdAt: "2026-10-05T00:00:00.000Z", orderId: "evm-last" }),
    ],
  },
};

const getLimitOrdersSpy = spyOn(SwapKitApi, "getLimitOrders").mockImplementation(
  (async (query) => responses[query?.sourceAddress ?? ""]) as typeof SwapKitApi.getLimitOrders,
);

afterAll(() => getLimitOrdersSpy.mockRestore());

describe("fetchLimitOrderPage", () => {
  test("a still-paging address floors at its last order, an exhausted one has no floor", async () => {
    const page = await fetchLimitOrderPage({ [BTC]: undefined, [EVM]: undefined });

    expect(page.floors).toEqual({ [BTC]: null, [EVM]: "2026-10-05T00:00:00.000Z" });
    expect(page.cursors).toEqual({ [BTC]: null, [EVM]: "eyJ2IjoxfQ" });
  });
});
