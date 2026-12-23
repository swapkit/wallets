import { AssetValue, type Chain } from "@swapkit/helpers";
import { useMemo, useState } from "react";
import { canonicalAssetIdentifier } from "../lib/asset-aliases";
import { matchesTokenCategory } from "../lib/token-categories";
import { sortVerifiedFirst, verifiedTokenKey } from "../lib/verified-tokens";
import { useWalletsConfig } from "../swapkit-config-context";
import { assetsByChain, assetsByNormalizedIdentifier, assetsMap, useSwapKit } from "../swapkit-context";
import type { UseFilteredSortedAssetsFilters } from "../types";
import { useDebouncedEffect } from "./use-debounced-effect";
import { useFirstLoad } from "./use-first-load";
import { useStableOrder } from "./use-stable-order";
import { useTokenCategories } from "./use-token-categories";
import { type TokenSearchAsset, useTokenSearch } from "./use-token-search";
import { useVerifiedTokens } from "./use-verified-tokens";

function resolveSwapToAssets(
  swapToAssets: { identifier: string }[],
  assetsMapParam: Map<string, AssetValue> | undefined,
  normalizedIndexParam: Map<string, AssetValue> | undefined,
): AssetValue[] {
  const resolved: AssetValue[] = [];
  for (const swapToAsset of swapToAssets) {
    const identifier = canonicalAssetIdentifier(swapToAsset.identifier);
    const fromMap = assetsMapParam?.get(identifier) ?? normalizedIndexParam?.get(identifier.toLowerCase());
    if (fromMap) {
      resolved.push(fromMap);
    } else {
      try {
        resolved.push(AssetValue.from({ asset: identifier }));
      } catch {
        // skip unresolvable assets
      }
    }
  }
  return resolved;
}

function collectAssetsToFilter({
  assetsByChain,
  assetsMapParam,
  normalizedIndexParam,
  options,
  selectedNetworks,
  swapToAssets,
}: {
  assetsByChain: Map<Chain, AssetValue[]>;
  assetsMapParam?: Map<string, AssetValue>;
  normalizedIndexParam?: Map<string, AssetValue>;
  options?: { filterBySwapTo?: boolean };
  selectedNetworks: Chain[];
  swapToAssets: { identifier: string }[];
}): AssetValue[] {
  if (options?.filterBySwapTo) {
    const resolved = resolveSwapToAssets(swapToAssets, assetsMapParam, normalizedIndexParam);

    if (selectedNetworks.length > 0) {
      const networkSet = new Set(selectedNetworks);
      return resolved.filter((a) => networkSet.has(a.chain));
    }
    return resolved;
  }

  return selectedNetworks.length > 0
    ? selectedNetworks.flatMap((chain) => assetsByChain.get(chain) ?? [])
    : Array.from(assetsByChain.values()).flat();
}

function applySearchAndBalance(
  assets: AssetValue[],
  searchQuery: string,
  balanceLookup: Map<string, AssetValue>,
  tokenNames?: ReadonlyMap<string, string>,
  matchingKeys?: ReadonlySet<string>,
): AssetValue[] {
  const results: AssetValue[] = [];
  const seenIdentifiers = new Set<string>();

  for (const asset of assets) {
    if (!asset?.ticker || !asset?.chain || (!asset?.address && !asset?.chainId)) continue;

    const assetIdentifier = asset.toString();
    if (seenIdentifiers.has(assetIdentifier)) continue;

    if (searchQuery.length >= 1) {
      const identifier = assetIdentifier.toLowerCase();
      const key = verifiedTokenKey(assetIdentifier);
      const matchesSearch =
        identifier.includes(searchQuery) ||
        asset.symbol?.toLowerCase()?.includes(searchQuery) ||
        tokenNames?.get(key)?.toLowerCase().includes(searchQuery) ||
        matchingKeys?.has(key);

      if (!matchesSearch) continue;
    }

    seenIdentifiers.add(assetIdentifier);
    const balance = balanceLookup.get(assetIdentifier);
    results.push(balance ? asset.set(balance) : asset);
  }

  return results;
}

function applyTokenSearchAndBalance(
  tokenSearchAssets: TokenSearchAsset[],
  searchQuery: string,
  balanceLookup: Map<string, AssetValue>,
): AssetValue[] {
  const results: AssetValue[] = [];

  for (const { asset, name } of tokenSearchAssets) {
    if (searchQuery.length >= 1) {
      const matchesSearch =
        asset.toString().toLowerCase().includes(searchQuery) ||
        asset.symbol.toLowerCase().includes(searchQuery) ||
        name.toLowerCase().includes(searchQuery);

      if (!matchesSearch) continue;
    }

    const balance = balanceLookup.get(asset.toString());
    results.push(balance ? asset.set(balance) : asset);
  }

  return results;
}

export function filterAndSortAssets({
  assetsByChain,
  assetsMap: assetsMapParam,
  assetsByNormalizedIdentifier: normalizedIndexParam,
  balanceLookup,
  options,
  searchQuery,
  selectedNetworks,
  swapToAssets,
  tokenNames,
  tokenSearchAssets = [],
  verifiedTokens = new Set(),
}: {
  assetsByChain: Map<Chain, AssetValue[]>;
  assetsMap?: Map<string, AssetValue>;
  assetsByNormalizedIdentifier?: Map<string, AssetValue>;
  balanceLookup: Map<string, AssetValue>;
  options?: { filterBySwapTo?: boolean };
  searchQuery: string;
  selectedNetworks: Chain[];
  swapToAssets: { identifier: string }[];
  tokenNames?: ReadonlyMap<string, string>;
  tokenSearchAssets?: TokenSearchAsset[];
  verifiedTokens?: ReadonlySet<string>;
}) {
  const lowerSearchQuery = searchQuery.trim().toLowerCase();

  const assetsToFilter = collectAssetsToFilter({
    assetsByChain,
    assetsMapParam,
    normalizedIndexParam,
    options,
    selectedNetworks,
    swapToAssets,
  });

  // In a swap-to list a search result only helps to find the listed token, which keeps the identifier that list accepts
  const matchingKeys = options?.filterBySwapTo
    ? new Set(
        applyTokenSearchAndBalance(tokenSearchAssets, lowerSearchQuery, balanceLookup).map((asset) =>
          verifiedTokenKey(asset.toString()),
        ),
      )
    : undefined;

  const localResults = sortAssets({
    assets: applySearchAndBalance(assetsToFilter, lowerSearchQuery, balanceLookup, tokenNames, matchingKeys),
    searchQuery: lowerSearchQuery,
  });

  if (options?.filterBySwapTo || tokenSearchAssets.length === 0) {
    return sortVerifiedFirst(localResults, verifiedTokens, lowerSearchQuery, tokenNames);
  }

  const seenIdentifiers = new Set(localResults.map((asset) => asset.toString()));
  const selectedNetworkSet = new Set(selectedNetworks);
  const apiOnlyResults: AssetValue[] = [];
  const matchingTokenSearchAssets = tokenSearchAssets.filter(
    ({ asset }) => selectedNetworks.length === 0 || selectedNetworkSet.has(asset.chain),
  );

  for (const asset of applyTokenSearchAndBalance(matchingTokenSearchAssets, lowerSearchQuery, balanceLookup)) {
    const identifier = asset.toString();
    if (seenIdentifiers.has(identifier)) continue;
    seenIdentifiers.add(identifier);
    apiOnlyResults.push(asset);
  }

  return sortVerifiedFirst([...localResults, ...apiOnlyResults], verifiedTokens, lowerSearchQuery, tokenNames);
}

const NO_SWAP_TO_ASSETS: { identifier: string }[] = [];

export function useFilteredSortedAssets(options?: {
  filterBySwapTo?: boolean;
  isLoadingSwapTo?: boolean;
  isStrict?: boolean;
  swapToAssets?: { identifier: string }[];
}) {
  const { balancesByChain } = useSwapKit();
  const swapToAssets = options?.swapToAssets ?? NO_SWAP_TO_ASSETS;
  const { isChainAllowed } = useWalletsConfig();
  const [filters, setFilters] = useState<UseFilteredSortedAssetsFilters>({
    category: "all",
    searchQuery: "",
    selectedNetworks: [],
  });
  const category = filters.category ?? "all";
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const filterBySwapTo = options?.filterBySwapTo;
  // The swap-to pair request may never run (missing credentials) or fail — in
  // both cases swapToAssets stays empty. Filtering the output picker by an
  // empty pair list would render a dead-end "No assets found", so only filter
  // when we actually have pair data and fall back to the full catalog otherwise.
  const swapToFilterActive = Boolean(filterBySwapTo) && (Boolean(options?.isStrict) || swapToAssets.length > 0);

  useDebouncedEffect(() => setDebouncedSearchQuery(filters.searchQuery ?? ""), [filters.searchQuery], {
    delay: 300,
    runImmediately: true,
  });
  const selectedNetworks = useMemo(
    () => (filters.selectedNetworks ?? []).filter(isChainAllowed),
    [filters.selectedNetworks, isChainAllowed],
  );
  const { assets: tokenSearchAssets, isSearching: isSearchingTokens } = useTokenSearch({
    category,
    query: filters.searchQuery ?? "",
    selectedNetworks,
  });
  const {
    isLoading: isLoadingVerifiedTokens,
    names: verifiedTokenNames,
    verified: verifiedTokenList,
  } = useVerifiedTokens();
  const { rwa: rwaTokens, stablecoin: stablecoinTokens } = useTokenCategories();
  const categoryTokens = category === "rwa" ? rwaTokens : category === "stablecoin" ? stablecoinTokens : undefined;
  const categoryAssets = categoryTokens?.assets;
  // Waits a little for these, so the list doesn't reorder under the user's eyes.
  const isWaitingForOrder = useFirstLoad("tokenData", isLoadingVerifiedTokens || rwaTokens.isLoading);
  const isLoadingTokenData = isWaitingForOrder || Boolean(categoryTokens?.isLoading);
  const hasCategoryError = Boolean(categoryTokens?.isLoadingError);
  const categoryApiAssets = useMemo(
    () => [...rwaTokens.assets, ...stablecoinTokens.assets],
    [rwaTokens.assets, stablecoinTokens.assets],
  );

  // Stablecoins and RWA come from their own lists; the static lists carry no category.
  const sourceByChain = useMemo(() => {
    if (!categoryAssets) return assetsByChain;
    const byChain = new Map<Chain, AssetValue[]>();
    for (const { asset } of categoryAssets) {
      byChain.set(asset.chain, [...(byChain.get(asset.chain) ?? []), asset]);
    }
    return byChain;
  }, [categoryAssets]);

  // Search results and the open category carry the flag too. Other categories would outrank ETH while the verified list is missing.
  const verifiedTokens = useMemo(() => {
    const flagged = [...tokenSearchAssets, ...(categoryAssets ?? [])].filter(({ isVerified }) => isVerified);
    if (flagged.length === 0) return verifiedTokenList;
    const merged = new Set(verifiedTokenList);
    for (const { asset } of flagged) merged.add(verifiedTokenKey(asset.toString()));
    return merged as ReadonlySet<string>;
  }, [tokenSearchAssets, categoryAssets, verifiedTokenList]);

  // Static token lists have no names. The verified list's name wins, so search only fills gaps.
  const tokenNames = useMemo(() => {
    if (tokenSearchAssets.length === 0 && categoryApiAssets.length === 0) return verifiedTokenNames;
    const names = new Map(verifiedTokenNames);
    for (const { asset, name } of [...categoryApiAssets, ...tokenSearchAssets]) {
      const key = verifiedTokenKey(asset.toString());
      if (name && !names.has(key)) names.set(key, name);
    }
    return names as ReadonlyMap<string, string>;
  }, [tokenSearchAssets, categoryApiAssets, verifiedTokenNames]);

  const filteredAssets = useMemo(() => {
    // Intersect with isChainAllowed in both branches — when the user picks no
    // chains we still need to exclude assets on chains the integrator disabled.
    const allowedNetworks =
      selectedNetworks.length > 0 ? selectedNetworks : Array.from(sourceByChain.keys()).filter(isChainAllowed);

    const balanceLookup = new Map<string, AssetValue>();
    for (const balances of balancesByChain.values()) {
      for (const { identifier, balance } of balances) {
        balanceLookup.set(identifier, balance);
      }
    }

    // An empty allowed list means "no filter" downstream, so drop disallowed chains from every source here.
    return filterAndSortAssets({
      assetsByChain: sourceByChain,
      assetsByNormalizedIdentifier,
      assetsMap,
      balanceLookup,
      options: { filterBySwapTo: swapToFilterActive },
      searchQuery: debouncedSearchQuery,
      selectedNetworks: allowedNetworks,
      swapToAssets,
      tokenNames,
      tokenSearchAssets,
      verifiedTokens,
    }).filter(
      (asset) =>
        isChainAllowed(asset.chain) &&
        matchesTokenCategory({ asset, category, rwaKeys: rwaTokens.keys, stablecoinKeys: stablecoinTokens.keys }),
    );
  }, [
    category,
    sourceByChain,
    rwaTokens.keys,
    stablecoinTokens.keys,
    debouncedSearchQuery,
    selectedNetworks,
    balancesByChain,
    swapToFilterActive,
    swapToAssets,
    tokenNames,
    tokenSearchAssets,
    verifiedTokens,
    isChainAllowed,
  ]);

  const { held, rest } = useStableOrder({
    assets: filteredAssets,
    isShown: !(isLoadingTokenData || options?.isLoadingSwapTo),
    view: [category, debouncedSearchQuery, ...selectedNetworks].join("|"),
  });

  const tokenLogoUrls = useMemo(() => {
    const logoUrls = new Map<string, string>();
    for (const { asset, logoURI } of [...categoryApiAssets, ...tokenSearchAssets]) {
      if (logoURI) logoUrls.set(asset.toString(), logoURI);
    }
    return logoUrls;
  }, [tokenSearchAssets, categoryApiAssets]);

  return useMemo(
    () => ({
      filters,
      hasCategoryError,
      held,
      isLoadingTokenData,
      isSearchingTokens,
      rest,
      rwaTokens: rwaTokens.keys,
      setFilters,
      tokenLogoUrls,
      tokenNames,
      verifiedTokens,
    }),
    [
      filters,
      hasCategoryError,
      held,
      isLoadingTokenData,
      isSearchingTokens,
      rest,
      rwaTokens.keys,
      tokenLogoUrls,
      tokenNames,
      verifiedTokens,
    ],
  );
}

function sortAssets({ assets, searchQuery }: { assets: AssetValue[]; searchQuery: string }) {
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: sorting logic requires multiple priority conditions
  return assets?.sort((assetValueA, assetValueB) => {
    const hasBalanceA = assetValueA?.getValue?.("number") > 0;
    const hasBalanceB = assetValueB?.getValue?.("number") > 0;

    const tickerA = assetValueA.ticker?.toLowerCase() ?? "";
    const tickerB = assetValueB.ticker?.toLowerCase() ?? "";

    const exactTickerMatchA = searchQuery.length >= 1 && tickerA === searchQuery;
    const exactTickerMatchB = searchQuery.length >= 1 && tickerB === searchQuery;

    const startsWithQueryA = searchQuery.length >= 1 && tickerA.startsWith(searchQuery);
    const startsWithQueryB = searchQuery.length >= 1 && tickerB.startsWith(searchQuery);

    if (exactTickerMatchA && hasBalanceA && !(exactTickerMatchB && hasBalanceB)) return -1;
    if (exactTickerMatchB && hasBalanceB && !(exactTickerMatchA && hasBalanceA)) return 1;

    if (exactTickerMatchA && !exactTickerMatchB) return -1;
    if (!exactTickerMatchA && exactTickerMatchB) return 1;

    if (hasBalanceA && !hasBalanceB) return -1;
    if (!hasBalanceA && hasBalanceB) return 1;

    if (startsWithQueryA && !startsWithQueryB) return -1;
    if (!startsWithQueryA && startsWithQueryB) return 1;

    if (assetValueA.type === "Native" && assetValueB.type !== "Native") return -1;
    if (assetValueA.type !== "Native" && assetValueB.type === "Native") return 1;

    return assetValueA.toString().localeCompare(assetValueB.toString());
  });
}
