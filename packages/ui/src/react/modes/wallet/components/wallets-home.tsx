"use client";

import { Chain, type WalletOption } from "@swapkit/helpers";
import { LogOut, Plus, RefreshCw, Search } from "lucide-react";
import { useId, useState } from "react";
import { formatCurrency } from "../../../../lib/utils";
import { AssetIcon } from "../../../components/simple/asset-icon";
import { ChainIcon } from "../../../components/simple/chain-icon";
import { Input } from "../../../components/ui/input";
import { useTokenPrices } from "../../../hooks/use-token-prices";
import { getBalanceUsd } from "../../../lib/balance";
import { getChainName } from "../../../lib/chain-catalog";
import { formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";
import type { BalanceDetails, DiscoveredWalletInfo } from "../../../types";
import { summarizeChainHoldings } from "../lib/chain-holdings";
import { AleoShieldedRow } from "./aleo-shielded-row";
import { CopyAddressButton } from "./copy-address-button";
import { DerivationNote, useChainDerivation } from "./derivation-note";
import { DrawerScreen, Hero, QuickAction, QuickActions, TokenMedia } from "./drawer-layout";
import { MediaRow, NestedRow, NestedRows, RowGroup, UsdAmount } from "./drawer-rows";
import { WalletBadge } from "./wallet-badge";

export type ChainSummary = {
  address: string;
  chain: Chain;
  balances: BalanceDetails[];
  usd: number;
  walletType: WalletOption | null;
};

export function WalletsHome({
  chains,
  totalUsd,
  walletCount,
  discoveredInfo,
  isRefreshing,
  walletLabel,
  onConnect,
  onDisconnect,
  onRefresh,
  onPickAsset,
  onOpenChain,
}: {
  chains: ChainSummary[];
  totalUsd: number;
  walletCount: number;
  discoveredInfo: (walletType: WalletOption | null) => DiscoveredWalletInfo | null;
  isRefreshing: boolean;
  walletLabel: (walletType: WalletOption | null) => string;
  onConnect: () => void;
  onDisconnect: () => void;
  onRefresh: () => void;
  onPickAsset: (asset: string) => void;
  onOpenChain?: (chain: Chain) => void;
}) {
  const searchId = useId();
  const { pricesByTokenId } = useTokenPrices();
  const usdOf = (balance: BalanceDetails["balance"]) => getBalanceUsd(balance, pricesByTokenId);
  const derivationOf = useChainDerivation();
  const [query, setQuery] = useState("");
  const [expandedChains, setExpandedChains] = useState<ReadonlySet<Chain>>(new Set());
  const normalized = query.trim().toLowerCase();

  const filtered = normalized
    ? chains.filter(
        ({ chain, balances }) =>
          chain.toLowerCase().includes(normalized) ||
          getChainName(chain).toLowerCase().includes(normalized) ||
          balances.some(
            ({ balance, identifier }) =>
              identifier.toLowerCase().includes(normalized) || balance.ticker.toLowerCase().includes(normalized),
          ),
      )
    : chains;
  const withBalance = filtered.filter(({ balances }) => balances.some(({ balance }) => balance.gt(0)));
  const empty = filtered.filter(({ balances }) => !balances.some(({ balance }) => balance.gt(0)));

  const pickAction = (chain: Chain, balance: BalanceDetails["balance"]) => ({
    label: `Use ${balance.ticker} on ${getChainName(chain)} to swap`,
    onClick: () => onPickAsset(balance.toString()),
  });

  const chainRowAction = (chain: Chain, balances: BalanceDetails[], heldCount: number) => {
    if (onOpenChain) return { label: undefined, onClick: () => onOpenChain(chain) };
    const single = heldCount === 1 ? balances.find(({ balance }) => balance.gt(0))?.balance : undefined;
    return single ? pickAction(chain, single) : { label: undefined, onClick: undefined };
  };

  const showMore = (chain: Chain) =>
    onOpenChain ? onOpenChain(chain) : setExpandedChains((prev) => new Set(prev).add(chain));

  const renderRow = ({ address, chain, balances, usd, walletType }: ChainSummary) => {
    const chainName = getChainName(chain);
    const expanded = !onOpenChain && expandedChains.has(chain);
    const { label, nested, moreCount, heldCount } = summarizeChainHoldings({
      balances,
      limit: expanded ? Number.POSITIVE_INFINITY : undefined,
      usdOf,
    });
    const chainAction = chainRowAction(chain, balances, heldCount);
    const hasAleoRow = chain === Chain.Aleo && !!address;
    const derivation = derivationOf(chain);

    return (
      <div key={chain}>
        <MediaRow
          amount={formatCurrency(usd)}
          amountSub={label}
          chevron={!!onOpenChain}
          label={chainAction.label}
          media={
            <TokenMedia
              badge={<WalletBadge discoveredInfo={discoveredInfo(walletType)} walletType={walletType} />}
              src={<ChainIcon chain={chain} className="sk-ui-size-9" />}
            />
          }
          note={derivation && <DerivationNote derivation={derivation} />}
          onClick={chainAction.onClick}
          sub={address ? undefined : walletLabel(walletType)}
          subAction={address ? <CopyAddressButton address={address} variant="inline" /> : undefined}
          title={chainName}
        />
        {(nested.length > 0 || hasAleoRow) && (
          <NestedRows>
            {nested.map(({ balance, identifier, usd: assetUsd }) => (
              <NestedRow
                amount={<UsdAmount usd={assetUsd} />}
                amountSub={formatTokenAmountWithTicker(balance)}
                key={identifier}
                media={
                  <AssetIcon asset={balance.toString()} className="sk-ui-size-6 sk-ui-shrink-0" showSmallIcon={false} />
                }
                title={balance.ticker}
                {...pickAction(chain, balance)}
              />
            ))}
            {moreCount > 0 && (
              <NestedRow
                label={`Show ${moreCount} more on ${chainName}`}
                onClick={() => showMore(chain)}
                title={`+${moreCount} more`}
              />
            )}
            {hasAleoRow && <AleoShieldedRow address={address} key={address} variant="nested" />}
          </NestedRows>
        )}
      </div>
    );
  };

  const chainCount = chains.length;

  return (
    <DrawerScreen title="Wallets">
      <Hero
        amount={formatCurrency(totalUsd)}
        label="Total balance"
        sub={`${walletCount} wallet${walletCount === 1 ? "" : "s"} · ${chainCount} chain${chainCount === 1 ? "" : "s"}`}
      />

      <QuickActions>
        <QuickAction icon={Plus} label="Connect" onClick={onConnect} />
        <QuickAction disabled={isRefreshing} icon={RefreshCw} label="Refresh" onClick={onRefresh} spin={isRefreshing} />
        <QuickAction icon={LogOut} label={walletCount > 1 ? "Disconnect all" : "Disconnect"} onClick={onDisconnect} />
      </QuickActions>

      {chainCount > 6 && (
        <div className="sk-ui-relative">
          <label className="sk-ui-sr-only" htmlFor={searchId}>
            Search chains or tokens
          </label>
          <Search className="sk-ui-pointer-events-none sk-ui-absolute sk-ui-top-3 sk-ui-left-3 sk-ui-size-4 sk-ui-text-muted-foreground" />
          <Input
            className="sk-ui-pl-9"
            id={searchId}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search chains or tokens..."
            value={query}
            variant="filled"
          />
        </div>
      )}

      {withBalance.length > 0 && <RowGroup title="Chains">{withBalance.map(renderRow)}</RowGroup>}
      {empty.length > 0 && (
        <RowGroup title={withBalance.length ? "Other chains" : "Chains"}>{empty.map(renderRow)}</RowGroup>
      )}
      {!filtered.length && (
        <p className="sk-ui-m-0 sk-ui-py-8 sk-ui-text-center sk-ui-text-muted-foreground sk-ui-text-sm">
          {`No chains or tokens found matching "${query}"`}
        </p>
      )}
    </DrawerScreen>
  );
}
