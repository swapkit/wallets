"use client";

import { Chain } from "@swapkit/helpers";
import { ChevronDownIcon, ListFilterIcon, Loader2Icon, SearchIcon } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import { cn, formatCurrency } from "../../../lib/utils";
import { useFilteredSortedAssets } from "../../hooks/use-filtered-sorted-assets";
import { useMediaQuery } from "../../hooks/use-media-query";
import { showModal, useModal } from "../../hooks/use-modal";
import { useSwapTo } from "../../hooks/use-swap-to";
import { useTokenPrices } from "../../hooks/use-token-prices";
import { getChainName } from "../../lib/chain-catalog";
import { getTokenName, isVerifiedAsset } from "../../lib/verified-tokens";
import { useWalletsConfig } from "../../swapkit-config-context";
import { ChainIcon } from "../simple/chain-icon";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { FOCUS_RING } from "../ui/focus-ring";
import { Input } from "../ui/input";
import { ChainFilterPopover } from "./chain-filter-popover";
import { ChainFilterSheet } from "./chain-filter-sheet";
import { SwapAssetItem, SwapAssetPlaceholder } from "./swap-asset-item";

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
  const filtered = useFilteredSortedAssets(
    assetFilter
      ? { filterBySwapTo: true, isStrict: true, swapToAssets: assetFilter.assets ?? undefined }
      : { filterBySwapTo: isOutputSelect, swapToAssets },
  );
  const isLoadingSwapTo = assetFilter ? assetFilter.assets === null : isOutputSelect && isFetchingSwapTo;
  return { ...filtered, isLoadingSwapTo };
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

  const { assets, filters, isLoadingSwapTo, isSearchingTokens, setFilters, tokenLogoUrls, tokenNames, verifiedTokens } =
    usePickerAssets({ assetFilter, isOutputSelect, sellAsset });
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
  const hasActiveFilters = searchQuery.length > 0 || selectedNetworks.length > 0;
  const emptyState = (!searchQuery && assetFilter?.emptyState) || DEFAULT_EMPTY_STATE;

  const clearFilters = useCallback(() => {
    setSelectedNetworks([]);
    setFilters((f) => ({ ...f, searchQuery: "" }));
  }, [setFilters]);

  // Split into held vs rest. `assets` from the hook is already sorted balance-first,
  // but the visual grouping requires explicit partitioning.
  const { held, rest } = useMemo(() => {
    const limited = assets?.slice(0, 100) ?? [];
    const h: typeof limited = [];
    const r: typeof limited = [];
    for (const a of limited) {
      if ((a?.getValue?.("number") ?? 0) > 0) h.push(a);
      else r.push(a);
    }
    return { held: h, rest: r };
  }, [assets]);

  return (
    <Dialog {...modal}>
      <DialogContent className="sk-ui-flex sk-ui-flex-col sm:sk-ui-h-[620px] sm:!sk-ui-max-h-[min(90svh,620px)] max-sm:!sk-ui-top-0 max-sm:!sk-ui-left-0 max-sm:!sk-ui-translate-x-0 max-sm:!sk-ui-translate-y-0 max-sm:!sk-ui-h-svh max-sm:!sk-ui-max-h-none max-sm:!sk-ui-w-svw max-sm:!sk-ui-max-w-none max-sm:!sk-ui-rounded-none max-sm:!sk-ui-border-0">
        <DialogHeader>
          <DialogTitle>Select token</DialogTitle>
        </DialogHeader>

        {/* Search + chain filter popover trigger */}
        <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2">
          <div className="sk-ui-relative sk-ui-flex-1">
            <Input
              className="sk-ui-h-10 sk-ui-bg-secondary sk-ui-pl-9 sk-ui-text-base sk-ui-text-foreground"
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
                  "sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-rounded-full sk-ui-border sk-ui-px-2.5 sk-ui-py-1 sk-ui-text-xs sk-ui-font-medium sk-ui-leading-none sk-ui-transition-colors",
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
                <ChainIcon chain={chain} className="sk-ui-block sk-ui-size-3 sk-ui-shrink-0" />
                {getChainName(chain)}
              </button>
            );
          })}
        </div>

        {/* Scrollable grouped list. DialogContent is a fixed height on desktop (620px), so flex-1 here fills the remaining space. */}
        <div className="sk-ui--mx-6 sk-ui--mb-4 sk-ui-relative sk-ui-flex sk-ui-min-h-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-overflow-auto sk-ui-px-6 sk-ui-pb-6">
          {isLoadingSwapTo && (
            <div className="sk-ui-flex sk-ui-flex-1 sk-ui-items-center sk-ui-justify-center sk-ui-gap-2 sk-ui-py-10 sk-ui-text-muted-foreground">
              <Loader2Icon className="sk-ui-size-4 sk-ui-animate-spin" />
              <span className="sk-ui-text-sm">Finding available pairs…</span>
            </div>
          )}

          {!isLoadingSwapTo && held.length === 0 && rest.length === 0 ? (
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
          ) : !isLoadingSwapTo ? (
            <>
              {held.length > 0 && (
                <AssetGroup title="Your balances">
                  {held.map((asset) => (
                    <AssetRow
                      asset={asset}
                      isVerified={isVerifiedAsset(verifiedTokens, asset)}
                      key={`swap-asset-held-${asset.toString()}-${asset.chainId}`}
                      logoURI={tokenLogoUrls.get(asset.toString())}
                      name={getTokenName(tokenNames, asset)}
                      onSelect={(identifier) => modal.resolve({ confirmed: true, data: identifier })}
                      priceUSD={pricesByTokenId?.get(asset.toString())?.priceUSD}
                    />
                  ))}
                </AssetGroup>
              )}
              {rest.length > 0 && (
                <AssetGroup title={held.length ? "All tokens" : "Tokens"}>
                  {rest.map((asset) => (
                    <AssetRow
                      asset={asset}
                      isVerified={isVerifiedAsset(verifiedTokens, asset)}
                      key={`swap-asset-rest-${asset.toString()}-${asset.chainId}`}
                      logoURI={tokenLogoUrls.get(asset.toString())}
                      name={getTokenName(tokenNames, asset)}
                      onSelect={(identifier) => modal.resolve({ confirmed: true, data: identifier })}
                      priceUSD={pricesByTokenId?.get(asset.toString())?.priceUSD}
                    />
                  ))}
                </AssetGroup>
              )}
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AssetGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col">
      <header className="sk-ui-sticky sk-ui-top-0 sk-ui-z-10 sk-ui-bg-secondary sk-ui-pt-2 sk-ui-pb-1 sk-ui-text-[11px] sk-ui-font-semibold sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
        {title}
      </header>
      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-0.5">{children}</div>
    </div>
  );
}

function AssetRow({
  asset,
  isVerified,
  logoURI,
  name,
  onSelect,
  priceUSD,
}: {
  asset: ReturnType<typeof useFilteredSortedAssets>["assets"][number];
  isVerified: boolean;
  logoURI: string | undefined;
  name: string | undefined;
  onSelect: (identifier: string) => void;
  priceUSD: number | undefined;
}) {
  const identifier = asset.toString();
  const heldAmount = asset?.getValue("number") ?? 0;
  const hasBalance = heldAmount > 0;

  return (
    <div className="sk-ui-relative sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-2 sk-ui-rounded-lg sk-ui-px-3 sk-ui-py-2 hover:sk-ui-bg-bg-hover">
      <button
        aria-label={`${name || asset.ticker} on ${getChainName(asset.chain)}`}
        className={cn(
          "sk-ui-absolute sk-ui-inset-0 sk-ui-cursor-pointer sk-ui-rounded-lg sk-ui-border-0 sk-ui-bg-transparent",
          FOCUS_RING,
        )}
        onClick={() => onSelect(identifier)}
        type="button"
      />

      <SwapAssetItem
        asset={identifier}
        className="sk-ui-pointer-events-none"
        isVerified={isVerified}
        logoURI={logoURI}
        name={name}
        showAddress
        showName
      />

      {hasBalance && (
        <div className="sk-ui-pointer-events-none sk-ui-flex sk-ui-flex-col sk-ui-items-end">
          <span className="sk-ui-font-medium sk-ui-text-sm sk-ui-text-foreground">{asset.toSignificant(6)}</span>
          <span className="sk-ui--mt-0.5 sk-ui-text-muted-foreground sk-ui-text-xs">
            {priceUSD ? formatCurrency(priceUSD * heldAmount) : "\u00A0"}
          </span>
        </div>
      )}
    </div>
  );
}
