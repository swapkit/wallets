import { afterAll, expect, spyOn, test } from "bun:test";

import "../../../__tests__/setup-dom";

import { toast } from "../../../components/ui/sonner";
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

test("a deposit that can't be confirmed asks to check the wallet instead of saying the order failed", async () => {
  const warning = spyOn(toast, "warning").mockReturnValue("");
  const failure = spyOn(toast, "error").mockReturnValue("");
  const error = Object.assign(new Error("Dup transaction."), { errorKey: "toolbox_tron_broadcast_unconfirmed" });
  resetLimitOrderStore();
  useLimitOrderStore
    .getState()
    .holdOrder({
      build: { orderId: "order-1" },
      confirmed: true,
      kind: { flow: "deposit" },
      route: { buyAsset: "ETH.ETH", sellAsset: "TRON.TRX" },
    } as LimitHeldOrder);

  await resumeHeldLimitOrder({
    swapKit: { limitOrder: { sign: () => Promise.reject(error) } },
  } as unknown as LimitOrderContext);

  expect(warning.mock.calls[0]?.[0]).toMatch(/It may have gone through/);
  expect(failure).not.toHaveBeenCalled();
  warning.mockRestore();
  failure.mockRestore();
});
