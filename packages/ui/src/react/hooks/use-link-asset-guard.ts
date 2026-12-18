"use client";

import { AssetValue, SwapKitApi } from "@swapkit/helpers";
import { useEffect, useRef } from "react";
import { canonicalAssetIdentifier } from "../lib/asset-aliases";
import { hasApiAuth } from "../lib/query-client";
import { assetsByNormalizedIdentifier, loadFullTokenLists } from "../swapkit-context";

type LinkAssetLookups = {
  isListed: (normalizedIdentifier: string) => Promise<boolean>;
  existsInApi: (asset: AssetValue, normalizedIdentifier: string) => Promise<boolean>;
};

const normalize = (identifier: string) => canonicalAssetIdentifier(identifier).toLowerCase();

const defaultLookups: LinkAssetLookups = {
  existsInApi: async (asset, normalizedIdentifier) => {
    if (!hasApiAuth() || !asset.address) return false;
    const { tokens } = await SwapKitApi.searchTokens({ chain: asset.chain, limit: 25, query: asset.address });
    return tokens.some((token) => normalize(token.identifier) === normalizedIdentifier);
  },
  isListed: async (normalizedIdentifier) => {
    await loadFullTokenLists();
    return assetsByNormalizedIdentifier.has(normalizedIdentifier);
  },
};

// A link may name any identifier; only natives and tokens our lists or the API know are allowed through.
export async function isKnownLinkAsset(identifier: string, lookups: LinkAssetLookups = defaultLookups) {
  let asset: AssetValue;
  try {
    asset = AssetValue.from({ asset: identifier });
  } catch {
    return false;
  }
  if (asset.isGasAsset) return true;

  const normalizedIdentifier = normalize(asset.toString());
  try {
    return (await lookups.isListed(normalizedIdentifier)) || (await lookups.existsInApi(asset, normalizedIdentifier));
  } catch {
    return false;
  }
}

export function useLinkAssetGuard({
  defaultPair,
  inputAsset,
  outputAsset,
  setInputAsset,
  setOutputAsset,
  syncUrl,
}: {
  defaultPair: { input: string; output: string };
  inputAsset: string;
  outputAsset: string;
  setInputAsset: (asset: string) => void;
  setOutputAsset: (asset: string) => void;
  syncUrl: boolean;
}) {
  const latest = useRef({ inputAsset, outputAsset });
  latest.current = { inputAsset, outputAsset };
  const linkPair = useRef(syncUrl ? { input: inputAsset, output: outputAsset } : null);

  // Only the assets the page opened with came from the link; later picks come from the selector.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once for the assets the page was opened with
  useEffect(() => {
    const pair = linkPair.current;
    linkPair.current = null;
    if (!pair) return;

    const sides = [
      { fallback: defaultPair.input, key: "inputAsset", set: setInputAsset, value: pair.input },
      { fallback: defaultPair.output, key: "outputAsset", set: setOutputAsset, value: pair.output },
    ] as const;

    for (const { fallback, key, set, value } of sides) {
      if (!value || value === fallback) continue;
      void isKnownLinkAsset(value).then((known) => {
        if (!known && latest.current[key] === value) set(fallback);
      });
    }
  }, []);
}
