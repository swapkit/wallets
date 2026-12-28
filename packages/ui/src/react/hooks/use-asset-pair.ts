"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { isPlainAmount } from "../lib/amount-input";
import { getAssetChain } from "../lib/asset-chain";
import { pickDefaultAssetPair } from "../lib/chain-catalog";
import { useWidgetFormStore } from "../stores/widget-form-store";
import { useWalletsConfig } from "../swapkit-config-context";
import { useAssetResolution, useMarkAssetResolved } from "./use-asset-resolution";
import { useWidgetStateParam } from "./use-widget-state-param";

function useResolvedAssetParam({
  trustedAssets,
  ...param
}: Parameters<typeof useWidgetStateParam>[0] & { trustedAssets: string[] }) {
  const [requestedAsset, setRequestedAsset] = useWidgetStateParam(param);
  const resolution = useAssetResolution(requestedAsset, { trusted: trustedAssets.includes(requestedAsset) });
  const markAssetResolved = useMarkAssetResolved();

  useEffect(() => {
    if (requestedAsset && resolution === "unknown") setRequestedAsset("");
  }, [requestedAsset, resolution, setRequestedAsset]);

  const setAsset = useCallback(
    (asset: string) => {
      markAssetResolved(asset);
      setRequestedAsset(asset);
    },
    [markAssetResolved, setRequestedAsset],
  );

  return [resolution === "resolved" ? requestedAsset : "", setAsset, requestedAsset] as const;
}

export function useAssetPair({
  initialInputAsset,
  initialOutputAsset,
  syncUrl,
}: {
  initialInputAsset?: string | null;
  initialOutputAsset?: string | null;
  syncUrl: boolean;
}) {
  const { effectiveChains, isChainAllowed } = useWalletsConfig();

  const defaultAssetPair = useMemo(() => pickDefaultAssetPair(effectiveChains), [effectiveChains]);

  const {
    applyAssetPropChanges,
    setStoredAmount,
    setStoredInputAsset,
    setStoredOutputAsset,
    storedAmount,
    storedInputAsset,
    storedOutputAsset,
  } = useWidgetFormStore(
    useShallow((state) => ({
      applyAssetPropChanges: state.applyAssetPropChanges,
      setStoredAmount: state.setAmount,
      setStoredInputAsset: state.setInputAsset,
      setStoredOutputAsset: state.setOutputAsset,
      storedAmount: state.amount,
      storedInputAsset: state.inputAsset,
      storedOutputAsset: state.outputAsset,
    })),
  );

  const inputAssetProp = initialInputAsset || null;
  const outputAssetProp = initialOutputAsset || null;
  useEffect(() => {
    if (syncUrl) return;
    applyAssetPropChanges({ input: inputAssetProp, output: outputAssetProp });
  }, [applyAssetPropChanges, inputAssetProp, outputAssetProp, syncUrl]);

  const [amount, setAmount] = useWidgetStateParam({
    defaultValue: "",
    key: "amount",
    onChange: setStoredAmount,
    syncUrl,
    value: storedAmount,
  });
  const trustedAssets = [defaultAssetPair.input, defaultAssetPair.output];
  const [inputAsset, setInputAsset, requestedInputAsset] = useResolvedAssetParam({
    defaultValue: inputAssetProp || defaultAssetPair.input,
    key: "input_asset",
    onChange: setStoredInputAsset,
    syncUrl,
    trustedAssets,
    value: storedInputAsset,
  });
  const [outputAsset, setOutputAsset, requestedOutputAsset] = useResolvedAssetParam({
    defaultValue: outputAssetProp || defaultAssetPair.output,
    key: "output_asset",
    onChange: setStoredOutputAsset,
    syncUrl,
    trustedAssets,
    value: storedOutputAsset,
  });

  const inputAssetChain = useMemo(() => getAssetChain(inputAsset), [inputAsset]);
  const outputAssetChain = useMemo(() => getAssetChain(outputAsset), [outputAsset]);

  // Only promote a new default on sides still holding the previous default, so manual picks survive.
  const previousDefaultPair = useRef(defaultAssetPair);
  useEffect(() => {
    const prev = previousDefaultPair.current;
    const inputDisallowed = inputAssetChain && !isChainAllowed(inputAssetChain);
    const outputDisallowed = outputAssetChain && !isChainAllowed(outputAssetChain);
    const inputUntouched = requestedInputAsset === prev.input;
    const outputUntouched = requestedOutputAsset === prev.output;
    const defaultsChanged = prev.input !== defaultAssetPair.input || prev.output !== defaultAssetPair.output;

    if (inputDisallowed || (defaultsChanged && inputUntouched)) {
      setInputAsset(defaultAssetPair.input);
    }
    if (outputDisallowed || (defaultsChanged && outputUntouched)) {
      setOutputAsset(defaultAssetPair.output);
    }
    previousDefaultPair.current = defaultAssetPair;
  }, [
    requestedInputAsset,
    requestedOutputAsset,
    inputAssetChain,
    outputAssetChain,
    isChainAllowed,
    defaultAssetPair,
    setInputAsset,
    setOutputAsset,
  ]);

  return {
    amount: isPlainAmount(amount) ? amount : "",
    inputAsset,
    inputAssetChain,
    outputAsset,
    outputAssetChain,
    setAmount,
    setInputAsset,
    setOutputAsset,
  };
}
