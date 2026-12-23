"use client";

import { Chain, type TokenCategory } from "@swapkit/helpers";
import { ChevronDownIcon, ListFilterIcon, Loader2Icon, SearchIcon } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import { cn } from "../../../lib/utils";
import { useFilteredSortedAssets } from "../../hooks/use-filtered-sorted-assets";
import { useMediaQuery } from "../../hooks/use-media-query";
import { showModal, useModal } from "../../hooks/use-modal";
import { useSwapTo } from "../../hooks/use-swap-to";
import { useTokenCategories } from "../../hooks/use-token-categories";
import { useTokenPrices } from "../../hooks/use-token-prices";
import { useVerifiedTokens } from "../../hooks/use-verified-tokens";
import { getChainName } from "../../lib/chain-catalog";
import { useApiConfig } from "../../lib/query-client";
import {
  getCategoryEmptyTitle,
  getCategoryErrorTitle,
  getCategoryGroupTitle,
  TOKEN_CATEGORY_TABS,
} from "../../lib/token-categories";
import { getTokenName, isVerifiedAsset, verifiedTokenKey } from "../../lib/verified-tokens";
import { RowGroup } from "../../modes/wallet/components/drawer-rows";
import { useWalletsConfig } from "../../swapkit-config-context";
import { ChainIcon } from "../simple/chain-icon";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { ChainFilterPopover } from "./chain-filter-popover";
import { ChainFilterSheet } from "./chain-filter-sheet";
import { SwapAssetItem, SwapAssetPlaceholder } from "./swap-asset-item";
import { TokenSelectRow } from "./token-select-row";

// Quick-filter pills shown under the search bar. First-class chains most users swap to/from.
const POPULAR_CHAIN_PILLS = [Chain.Bitcoin, Chain.Ethereum, Chain.Solana, Chain.Tron, Chain.Base] as const;

export type AssetPickerFilter = {
  assets: { identifier: string }[] | null;
  chains?: Chain[];
  emptyState?: { body: string; title: string };
};

type AssetFilterStore = StoreApi<AssetPickerFilter | undefined>;

const NO_ASSET_FILTER_STORE: AssetFilterStore = createStore<AssetPickerFilter | undefined>(() => undefined);

const DEFAULT_EMPTY_STATE = {
  body: "Try changing the selected networks or the search query",
  title: "No assets found",
};

function usePickerAssets({
  assetFilter,
  isOutputSelect,
  sellAsset,
}: {
  assetFilter?: AssetPickerFilter;
  isOutputSelect: boolean;
  sellAsset?: string;
}) {
  const { swapToAssets, isFetchingSwapTo } = useSwapTo(isOutputSelect && !assetFilter ? sellAsset : undefined);
  const isLoadingSwapTo = assetFilter ? assetFilter.assets === null : isOutputSelect && isFetchingSwapTo;
  const filtered = useFilteredSortedAssets(
    assetFilter
      ? { filterBySwapTo: true, isLoadingSwapTo, isStrict: true, swapToAssets: assetFilter.assets ?? undefined }
      : { filterBySwapTo: isOutputSelect, isLoadingSwapTo, swapToAssets },
  );
  return { ...filtered, isLoading: isLoadingSwapTo || filtered.isLoadingTokenData, isLoadingSwapTo };
}

export const SwapAssetSelect = memo(function SwapAssetSelect({
  selectedAsset,
  setSelectedAsset,
  isOutputSelect = false,
  sellAsset,
  assetFilter,
}: {
  selectedAsset: string | undefined;
  setSelectedAsset: (asset: string) => void;
  isOutputSelect?: boolean;
  sellAsset?: string;
  assetFilter?: AssetPickerFilter;
}) {
  const [assetFilterStore] = useState(() => createStore<AssetPickerFilter | undefined>(() => assetFilter));
  // Warm the token metadata so the dialog opens with its final order.
  useVerifiedTokens();
  useTokenCategories();

  useEffect(() => {
    assetFilterStore.setState(assetFilter, true);
  }, [assetFilterStore, assetFilter]);

  const handleSelectAssetClick = async () => {
    const { confirmed, data: assetIdentifier } = await showModal<string>(
      <SwapAssetSelectTokenDialog
        assetFilterStore={assetFilterStore}
        isOutputSelect={isOutputSelect}
        sellAsset={sellAsset}
      />,
    );

    if (!confirmed) return;

    setSelectedAsset(assetIdentifier);
  };

  return (
    <Button
      className="sk-ui--ml-2 sk-ui-mt-1 sk-ui-w-auto sk-ui-min-w-48 sk-ui-max-w-1/2 sk-ui-rounded-lg sk-ui-px-2 sk-ui-transition-colors sk-ui-duration-100 hover:sk-ui-bg-bg-hover sk-ui-justify-start sk-ui-gap-1"
      onClick={handleSelectAssetClick}
      type="button"
      variant="unstyled">
      {selectedAsset ? <SwapAssetItem asset={selectedAsset} /> : <SwapAssetPlaceholder />}
    </Button>
  );
});

export function SwapAssetSelectTokenDialog({
  isOutputSelect = false,
  sellAsset,
  assetFilterStore = NO_ASSET_FILTER_STORE,
}: {
  isOutputSelect?: boolean;
  sellAsset?: string;
  assetFilterStore?: AssetFilterStore;
}) {
  const modal = useModal();
  const assetFilter = useStore(assetFilterStore);

  const {
    assets,
    filters,
    hasCategoryError,
    isLoading,
    isLoadingSwapTo,
    isSearchingTokens,
    rwaTokens,
    setFilters,
    tokenLogoUrls,
    tokenNames,
    verifiedTokens,
  } = usePickerAssets({ assetFilter, isOutputSelect, sellAsset });
  const { pricesByTokenId } = useTokenPrices();
  const { effectiveChains, isChainAllowed } = useWalletsConfig();
  const filterChains = assetFilter?.chains;

  const pickerChains = useMemo(
    () => (filterChains ? effectiveChains.filter((chain) => filterChains.includes(chain)) : effectiveChains),
    [effectiveChains, filterChains],
  );
  const popularChainPills = useMemo(
    () =>
      POPULAR_CHAIN_PILLS.filter((chain) => isChainAllowed(chain) && (!filterChains || filterChains.includes(chain))),
    [isChainAllowed, filterChains],
  );

  const [selectedNetworks, setSelectedNetworks] = useState<Chain[]>([]);
  const [chainFilterOpen, setChainFilterOpen] = useState(false);
  const chainFilterTriggerRef = useRef<HTMLButtonElement>(null);
  // Mobile breakpoint per the design — keeps the asset list out from behind the picker
  // and gives the search input the keyboard real estate it needs.
  const isMobileChainFilter = useMediaQuery("(max-width: 639px)");

  useEffect(() => {
    setFilters((f) => ({ ...f, selectedNetworks }));
  }, [selectedNetworks, setFilters]);

  const searchQuery = filters?.searchQuery ?? "";
  const category = filters?.category ?? "all";
  const setCategory = useCallback((next: TokenCategory) => setFilters((f) => ({ ...f, category: next })), [setFilters]);
  const singleChainName =
    selectedNetworks.length === 1 && selectedNetworks[0] ? getChainName(selectedNetworks[0]) : undefined;
  const hasActiveFilters = searchQuery.length > 0 || selectedNetworks.length > 0;
  const emptyState = (!searchQuery && assetFilter?.emptyState) || DEFAULT_EMPTY_STATE;

  const clearFilters = useCallback(() => {
    setSelectedNetworks([]);
    setFilters((f) => ({ ...f, searchQuery: "" }));
  }, [setFilters]);

  // Split into held vs rest. `assets` from the hook is already sorted balance-first,
  // but the visual grouping requires explicit partitioning.
  // Balances are never cut by the 100-row cap, which applies to the rest of the list.
  const { held, rest } = useMemo(() => {
    const all = assets ?? [];
    const h: typeof all = [];
    const r: typeof all = [];
    for (const a of all) {
      if ((a?.getValue?.("number") ?? 0) > 0) h.push(a);
      else if (r.length < 100) r.push(a);
    }
    return { held: h, rest: r };
  }, [assets]);

  return (
    <Dialog {...modal}>
      <DialogContent className="sk-ui-flex sk-ui-flex-col sk-ui-bg-background sm:sk-ui-h-[620px] sm:!sk-ui-max-h-[min(90svh,620px)] max-sm:!sk-ui-top-0 max-sm:!sk-ui-left-0 max-sm:!sk-ui-translate-x-0 max-sm:!sk-ui-translate-y-0 max-sm:!sk-ui-h-svh max-sm:!sk-ui-max-h-none max-sm:!sk-ui-w-svw max-sm:!sk-ui-max-w-none max-sm:!sk-ui-rounded-none max-sm:!sk-ui-border-0">
        <DialogHeader>
          <DialogTitle>Select token</DialogTitle>
        </DialogHeader>

        {/* Search + chain filter popover trigger */}
        <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2">
          <div className="sk-ui-relative sk-ui-flex-1">
            <Input
              className="sk-ui-h-10 sk-ui-bg-secondary sk-ui-pl-9 sk-ui-text-base sk-ui-text-foreground focus-visible:sk-ui-ring-0 focus-visible:sk-ui-ring-offset-0"
              onChange={(e) => setFilters((f) => ({ ...f, searchQuery: e.target.value }))}
              placeholder="Search by name, symbol or address"
              value={searchQuery}
            />
            {isSearchingTokens ? (
              <Loader2Icon className="sk-ui--translate-y-1/2 sk-ui-absolute sk-ui-top-1/2 sk-ui-left-3 sk-ui-size-4 sk-ui-animate-spin sk-ui-text-muted-foreground" />
            ) : (
              <SearchIcon className="sk-ui--translate-y-1/2 sk-ui-absolute sk-ui-top-1/2 sk-ui-left-3 sk-ui-size-4 sk-ui-text-muted-foreground" />
            )}
          </div>

          <div className="sk-ui-relative">
            <Button
              className={cn(
                "sk-ui-h-10 sk-ui-gap-1.5 sk-ui-border sk-ui-border-transparent sk-ui-text-foreground",
                selectedNetworks.length > 0 && "sk-ui-border-accent/40 sk-ui-bg-bg-active",
              )}
              onClick={() => setChainFilterOpen((v) => !v)}
              ref={chainFilterTriggerRef}
              size="sm"
              variant="ghost">
              <ListFilterIcon className="sk-ui-size-4" />
              <span>Chains</span>
              <span className="sk-ui-inline-block sk-ui-min-w-[1.25rem] sk-ui-text-center sk-ui-tabular-nums sk-ui-text-muted-foreground">
                {selectedNetworks.length === 0 ? "All" : selectedNetworks.length}
              </span>
              <ChevronDownIcon
                className={cn(
                  "sk-ui-size-3 sk-ui-transition-transform sk-ui-duration-200",
                  chainFilterOpen && "sk-ui-rotate-180",
                )}
              />
            </Button>
            {isMobileChainFilter ? (
              <ChainFilterSheet
                allChains={pickerChains}
                onChange={setSelectedNetworks}
                onOpenChange={setChainFilterOpen}
                open={chainFilterOpen}
                selected={selectedNetworks}
              />
            ) : (
              chainFilterOpen && (
                <ChainFilterPopover
                  allChains={pickerChains}
                  onChange={setSelectedNetworks}
                  onClose={() => setChainFilterOpen(false)}
                  selected={selectedNetworks}
                  triggerRef={chainFilterTriggerRef}
                />
              )
            )}
          </div>
        </div>

        {/* Popular chain pills — quick toggles */}
        <div className="sk-ui-flex sk-ui-flex-wrap sk-ui-gap-1.5">
          {popularChainPills.map((chain) => {
            const isOn = selectedNetworks.includes(chain);
            return (
              <button
                aria-pressed={isOn}
                className={cn(
                  "sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-rounded-full sk-ui-border sk-ui-px-2.5 sk-ui-py-1.5 sk-ui-font-medium sk-ui-text-[13px] sk-ui-leading-none sk-ui-transition-colors",
                  isOn
                    ? "sk-ui-border-accent/40 sk-ui-bg-bg-active sk-ui-text-foreground"
                    : "sk-ui-border-border sk-ui-bg-transparent sk-ui-text-muted-foreground hover:sk-ui-bg-bg-hover hover:sk-ui-text-foreground",
                )}
                key={chain}
                onClick={() => {
                  setSelectedNetworks((prev) =>
                    prev.includes(chain) ? prev.filter((c) => c !== chain) : [...prev, chain],
                  );
                }}
                type="button">
                <ChainIcon chain={chain} className="sk-ui-block sk-ui-size-4 sk-ui-shrink-0 sk-ui-rounded-full" />
                {getChainName(chain)}
              </button>
            );
          })}
        </div>

        <TokenCategoryTabs category={category} onChange={setCategory} />

        {/* Scrollable grouped list. DialogContent is a fixed height on desktop (620px), so flex-1 here fills the remaining space. */}
        <div className="sk-ui--mx-6 sk-ui--mb-4 sk-ui-relative sk-ui-flex sk-ui-min-h-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-overflow-auto sk-ui-px-6 sk-ui-pb-6 [&::-webkit-scrollbar]:sk-ui-hidden [scrollbar-width:none]">
          {isLoading && (
            <div className="sk-ui-flex sk-ui-flex-1 sk-ui-items-center sk-ui-justify-center sk-ui-gap-2 sk-ui-py-10 sk-ui-text-muted-foreground">
              <Loader2Icon className="sk-ui-size-4 sk-ui-animate-spin" />
              <span className="sk-ui-text-sm">{isLoadingSwapTo ? "Finding available pairs…" : "Loading tokens…"}</span>
            </div>
          )}

          {!isLoading && held.length === 0 && rest.length === 0 ? (
            category !== "all" && (searchQuery || hasCategoryError) ? (
              <TokenCategoryEmptyState
                category={category}
                hasError={hasCategoryError}
                onSearchAll={() => setCategory("all")}
                query={searchQuery}
              />
            ) : (
              <div className="sk-ui-flex sk-ui-flex-1 sk-ui-flex-col sk-ui-items-center sk-ui-justify-center sk-ui-gap-2 sk-ui-py-10 sk-ui-text-center">
                <span className="sk-ui-font-medium sk-ui-text-foreground">{emptyState.title}</span>
                <span
                  className={cn(
                    "sk-ui-text-muted-foreground sk-ui-text-sm",
                    assetFilter?.emptyState && "sk-ui-max-w-[280px]",
                  )}>
                  {emptyState.body}
                </span>
                {hasActiveFilters && (
                  <Button className="sk-ui-mt-1" onClick={clearFilters} size="sm" variant="ghost">
                    Clear filters
                  </Button>
                )}
              </div>
            )
          ) : !isLoading ? (
            <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-4">
              {[
                { assets: held, key: "held", title: "Your balances" },
                { assets: rest, key: "rest", title: getCategoryGroupTitle(category, singleChainName) },
              ].map(
                (group) =>
                  group.assets.length > 0 && (
                    <RowGroup card key={group.key} title={group.title}>
                      {group.assets.map((asset) => (
                        <TokenSelectRow
                          asset={asset}
                          isRwa={category === "all" && rwaTokens.has(verifiedTokenKey(asset.toString()))}
                          isVerified={isVerifiedAsset(verifiedTokens, asset)}
                          key={`swap-asset-${group.key}-${asset.toString()}-${asset.chainId}`}
                          logoURI={tokenLogoUrls.get(asset.toString())}
                          name={getTokenName(tokenNames, asset)}
                          onSelect={(identifier) => modal.resolve({ confirmed: true, data: identifier })}
                          priceUSD={pricesByTokenId?.get(asset.toString())?.priceUSD}
                        />
                      ))}
                    </RowGroup>
                  ),
              )}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TokenCategoryTabs({
  category,
  onChange,
}: {
  category: TokenCategory;
  onChange: (category: TokenCategory) => void;
}) {
  // The category lists come from the API, which needs credentials
  const { hasAuth } = useApiConfig();
  if (!hasAuth) return null;

  return (
    <div
      aria-label="Token category"
      className="sk-ui-flex sk-ui-gap-4 sk-ui-border-b sk-ui-border-border"
      role="tablist">
      {TOKEN_CATEGORY_TABS.map(({ label, value }) => (
        <button
          aria-selected={category === value}
          className={cn(
            "sk-ui-relative sk-ui--mb-px sk-ui-cursor-pointer sk-ui-border-0 sk-ui-bg-transparent sk-ui-px-0 sk-ui-pb-2.5 sk-ui-font-medium sk-ui-text-[13px] sk-ui-leading-4 sk-ui-transition-colors",
            category === value ? "sk-ui-text-foreground" : "sk-ui-text-muted-foreground hover:sk-ui-text-foreground",
          )}
          key={value}
          onClick={() => onChange(value)}
          role="tab"
          type="button">
          {label}
          {category === value && (
            <span
              aria-hidden="true"
              className="sk-ui-absolute sk-ui-inset-x-0 sk-ui-bottom-0 sk-ui-h-0.5 sk-ui-rounded-full sk-ui-bg-foreground"
            />
          )}
        </button>
      ))}
    </div>
  );
}

function TokenCategoryEmptyState({
  category,
  hasError,
  onSearchAll,
  query,
}: {
  category: TokenCategory;
  hasError: boolean;
  onSearchAll: () => void;
  query: string;
}) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-1.5 sk-ui-rounded-card sk-ui-bg-bg-surface sk-ui-px-4 sk-ui-py-10 sk-ui-text-center">
      <SearchIcon aria-hidden="true" className="sk-ui-size-5 sk-ui-text-muted-foreground" />
      <span className="sk-ui-font-medium sk-ui-text-foreground sk-ui-text-sm">
        {hasError ? getCategoryErrorTitle(category) : getCategoryEmptyTitle(category, query)}
      </span>
      {!hasError && <span className="sk-ui-text-muted-foreground sk-ui-text-xs">It may be in another category.</span>}
      <Button className="sk-ui-mt-2" onClick={onSearchAll} size="sm" variant="ghost">
        Search all tokens
      </Button>
    </div>
  );
}
