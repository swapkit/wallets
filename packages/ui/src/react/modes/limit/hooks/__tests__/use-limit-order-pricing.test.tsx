import { afterAll, beforeAll, expect, type Mock, spyOn, test } from "bun:test";

import "../../../../__tests__/setup-dom";

import type { LimitOrderQuoteRoute } from "@swapkit/helpers";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { resetLimitOrderStore } from "../../limit-order-store";
import { useLimitOrderPricing } from "../use-limit-order-pricing";
import * as quoteModule from "../use-limit-order-quote";

let effectiveFillPrice = "100";
let pricing: ReturnType<typeof useLimitOrderPricing>;
let quoteSpy: Mock<typeof quoteModule.useLimitOrderQuote>;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  quoteSpy = spyOn(quoteModule, "useLimitOrderQuote").mockImplementation((params) => ({
    error: null,
    isFetching: false,
    isPlaceholderData: false,
    refetch: async () => {},
    reset: () => {},
    result: params
      ? {
          params,
          route: { effectiveFillPrice, limitPrice: params.limitPrice, spotPrice: "100" } as LimitOrderQuoteRoute,
        }
      : null,
  }));
});

afterAll(() => {
  quoteSpy.mockRestore();
  resetLimitOrderStore();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = false;
});

function Harness() {
  pricing = useLimitOrderPricing({
    baseAmount: "1",
    buyAsset: "ETH.USDC-0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    buyPriceUsd: 1,
    direction: "sell",
    heldRoute: null,
    isPairSupported: true,
    quoteDecimals: 6,
    sellAsset: "ETH.ETH",
    sellPriceUsd: 100,
  });
  return null;
}

test("a preset stays selected across requotes until the price is typed manually", async () => {
  resetLimitOrderStore();
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => root.render(<Harness />));

  expect(pricing.preset).toBe(5);

  await act(async () => pricing.setPrice("110", 10));
  expect(pricing.preset).toBe(10);
  expect(Number(pricing.percent)).toBe(10);

  effectiveFillPrice = "103";
  await act(async () => root.render(<Harness />));

  expect(pricing.priceInput).toBe("110");
  expect(Number(pricing.percent)).not.toBe(10);
  expect(pricing.preset).toBe(10);

  await act(async () => pricing.setPrice("111"));
  expect(pricing.preset).toBeNull();

  await act(async () => root.unmount());
});

test("an emptied price keeps the price card while editing and returns to the default after a remount", async () => {
  resetLimitOrderStore();
  effectiveFillPrice = "100";
  const container = document.createElement("div");
  let root = createRoot(container);
  await act(async () => root.render(<Harness />));
  await act(async () => pricing.setPrice(""));

  expect(pricing.priceInput).toBe("");
  expect(pricing.displayRoute).not.toBeNull();
  expect(pricing.hasOrderRoute).toBe(false);
  expect(pricing.isPriceValid).toBe(false);

  await act(async () => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<Harness />));

  expect(pricing.priceInput).toBe("105.00");
  expect(pricing.preset).toBe(5);

  await act(async () => root.unmount());
});
