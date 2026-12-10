import { afterAll, expect, spyOn, test } from "bun:test";

import "../../../__tests__/setup-dom";

import * as modalModule from "../../../hooks/use-modal";
import { type LimitHeldOrder, resetLimitOrderStore, useLimitOrderStore } from "../limit-order-store";
import { type LimitOrderContext, resumeHeldLimitOrder } from "../place-limit-order";

const modalSpy = spyOn(modalModule, "showModal").mockResolvedValue({ confirmed: false } as never);

afterAll(() => {
  modalSpy.mockRestore();
  resetLimitOrderStore();
});

test("dismissing the confirmation keeps the user's price and preset", async () => {
  resetLimitOrderStore();
  const store = useLimitOrderStore.getState();
  store.setPrice("sell:eth.eth:eth.usdc", "110", 10);
  store.holdOrder({
    build: { orderId: "order-1" },
    confirmed: false,
    kind: { flow: "signature", needsApproval: false },
    route: { buyAsset: "ETH.USDC", sellAsset: "ETH.ETH" },
  } as LimitHeldOrder);

  await resumeHeldLimitOrder({} as LimitOrderContext);

  expect(useLimitOrderStore.getState().held).toBeNull();
  expect(useLimitOrderStore.getState().price).toEqual({ preset: 10, scope: "sell:eth.eth:eth.usdc", value: "110" });
});
