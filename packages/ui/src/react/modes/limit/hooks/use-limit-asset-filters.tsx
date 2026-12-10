"use client";

import type { AssetValue, LimitOrderTokensResponse } from "@swapkit/helpers";
import { useMemo } from "react";
import type { AssetPickerFilter } from "../../../components/composable/swap-asset-select";
import { useSwapKit } from "../../../swapkit-context";
import {
  getLimitAssetChains,
  getLimitInputAllowlist,
  getLimitOutputAllowlist,
  type LimitAssetOption,
} from "../lib/pairs";

const NO_ASSETS: LimitAssetOption[] = [];

const EMPTY_STATE = {
  body: "Limit orders are temporarily paused for this chain. Clear the chain filter to see what's still available.",
  title: "No tokens available right now",
};

const ERROR_STATE = { body: "Couldn't load tokens. Try again later.", title: "Tokens unavailable" };

function toFilter({
  emptyState,
  options,
  pending,
}: {
  emptyState: AssetPickerFilter["emptyState"];
  options: LimitAssetOption[] | null;
  pending: LimitAssetOption[] | null;
}) {
  return options
    ? { assets: options, chains: getLimitAssetChains(options), emptyState }
    : { assets: pending, emptyState };
}

export function useLimitAssetFilters({
  isLoadingTokens,
  isTokensError,
  sellValue,
  tokens,
}: {
  isLoadingTokens: boolean;
  isTokensError: boolean;
  sellValue: AssetValue | null;
  tokens: LimitOrderTokensResponse | null;
}) {
  const { swapKit, connectedWallets } = useSwapKit();
  const sellAsset = sellValue?.toString();
  const pending = isLoadingTokens ? null : NO_ASSETS;
  const emptyState = isTokensError && !tokens ? ERROR_STATE : EMPTY_STATE;

  const sellWallet = sellValue ? connectedWallets.get(sellValue.chain) : undefined;

  const allowedProviders = useMemo(() => {
    if (!swapKit || !sellValue || !sellWallet) return null;
    try {
      const providers = swapKit.limitOrder.allowedProviders({ sellAsset: sellValue });
      return providers.length ? providers : null;
    } catch {
      return null;
    }
  }, [swapKit, sellValue, sellWallet]);

  const inputOptions = useMemo(() => (tokens ? getLimitInputAllowlist(tokens) : null), [tokens]);

  const sellFilter = useMemo<AssetPickerFilter>(
    () => toFilter({ emptyState, options: inputOptions, pending }),
    [inputOptions, pending, emptyState],
  );

  const buyFilter = useMemo<AssetPickerFilter>(() => {
    const options =
      tokens && sellAsset ? getLimitOutputAllowlist({ providers: allowedProviders, sellAsset, tokens }) : inputOptions;
    return toFilter({ emptyState, options, pending });
  }, [tokens, sellAsset, allowedProviders, inputOptions, pending, emptyState]);

  return { buyFilter, sellFilter };
}
