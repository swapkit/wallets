"use client";

import type { LimitOrderTokensResponse } from "@swapkit/helpers";
import type { useAssetPair } from "../../../hooks/use-asset-pair";
import { getAssetChain } from "../../../lib/asset-chain";
import type { LimitDirection } from "../../../lib/limit-orders/price";
import { useWidgetFormStore } from "../../../stores/widget-form-store";
import { getLimitAssetSelection } from "../lib/pairs";
import { type LimitHeldOrder, useLimitOrderStore } from "../limit-order-store";

type AssetPair = ReturnType<typeof useAssetPair>;

function getLimitFormSource({
  held,
  pair,
  storedBuyAmount,
  storedDirection,
  tokens,
}: {
  held: LimitHeldOrder | null;
  pair: AssetPair;
  storedBuyAmount: string;
  storedDirection: LimitDirection;
  tokens: LimitOrderTokensResponse | null;
}) {
  if (!held) {
    const { buyAsset, sellAsset, unsupportedAssets } = getLimitAssetSelection({
      buyAsset: pair.outputAsset,
      sellAsset: pair.inputAsset,
      tokens,
    });
    return {
      amount: pair.amount,
      buyAmount: storedBuyAmount,
      buyAsset,
      buyChain: buyAsset ? pair.outputAssetChain : undefined,
      direction: storedDirection,
      held,
      heldRoute: null,
      sellAsset,
      sellChain: sellAsset ? pair.inputAssetChain : undefined,
      unsupportedAssets,
    };
  }

  const { direction, route } = held;
  return {
    amount: direction === "sell" ? route.sellAmount : pair.amount,
    buyAmount: direction === "buy" ? route.buyAmount : storedBuyAmount,
    buyAsset: route.buyAsset,
    buyChain: getAssetChain(route.buyAsset),
    direction,
    held,
    heldRoute: route,
    sellAsset: route.sellAsset,
    sellChain: getAssetChain(route.sellAsset),
    unsupportedAssets: [],
  };
}

export function useLimitFormSource(pair: AssetPair, tokens: LimitOrderTokensResponse | null) {
  const held = useLimitOrderStore((state) => state.held);
  const storedDirection = useLimitOrderStore((state) => state.direction);
  const storedBuyAmount = useLimitOrderStore((state) => state.buyAmount);
  const isPlacing = useWidgetFormStore((state) => state.pendingOperation === "limit");
  const source = getLimitFormSource({ held, pair, storedBuyAmount, storedDirection, tokens });
  const isFormLocked = isPlacing || !!held;
  return { ...source, isFormLocked, isPairLocked: isFormLocked || !source.sellAsset || !source.buyAsset, isPlacing };
}
