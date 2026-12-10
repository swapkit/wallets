"use client";

import type { Chain, WalletOption } from "@swapkit/helpers";
import { useCallback, useMemo, useState } from "react";
import { WALLET_DISPLAY_NAMES } from "./components/config";
import { WalletConnectDialog } from "./components/dialogs/wallet-connect-dialog";
import { Sheet, SheetContent } from "./components/ui/sheet";
import { useWalletModeEnabled } from "./components/widget-modes-context";
import { showModal, useModal } from "./hooks/use-modal";
import { useTokenPrices } from "./hooks/use-token-prices";
import { getBalanceUsd } from "./lib/balance";
import { getDiscoveredWalletInfo } from "./lib/discovered-wallet-info";
import { ChainHome } from "./modes/wallet/components/chain-home";
import { ChainMoreView } from "./modes/wallet/components/chain-more-view";
import { ReceiveView } from "./modes/wallet/components/receive-view";
import { SendFlow } from "./modes/wallet/components/send-flow";
import { type ChainSummary, WalletsHome } from "./modes/wallet/components/wallets-home";
import { getWalletType } from "./modes/wallet/lib/wallet-type";
import { getMoreAction } from "./modes/wallet/more-actions";
import { API_SUPPORTED_CHAINS, useSwapKit } from "./swapkit-context";
import type { DiscoveredWalletInfo } from "./types";

type SwapKitWalletDrawerProps = { inputAssetChain?: Chain };

type DrawerView =
  | { type: "wallets" }
  | { type: "chain"; chain: Chain }
  | { type: "send"; chain: Chain; asset?: string; address: string; walletName: string; walletType: WalletOption | null }
  | { type: "receive"; chain: Chain }
  | { type: "more"; chain: Chain }
  | { type: "more-action"; chain: Chain; actionId: string };

export function showSwapKitWalletDrawer(props?: SwapKitWalletDrawerProps) {
  return showModal(<SwapKitWalletDrawer {...props} />);
}

function walletLabel(walletType: WalletOption | null, discoveredInfo: DiscoveredWalletInfo | null): string {
  if (discoveredInfo?.name) return discoveredInfo.name;
  if (!walletType) return "unknown";
  return WALLET_DISPLAY_NAMES[walletType] ?? walletType;
}

export function SwapKitWalletDrawer({ inputAssetChain }: SwapKitWalletDrawerProps = {}) {
  const modal = useModal();
  const {
    disconnectWallet,
    balancesByChain,
    checkIfChainConnected,
    cardanoWalletInfo,
    eip6963WalletInfo,
    isRefreshingBalances,
    refreshBalances,
  } = useSwapKit();
  const { pricesByTokenId } = useTokenPrices();
  const walletEnabled = useWalletModeEnabled();
  const discoveredInfo = (walletType: WalletOption | null) =>
    getDiscoveredWalletInfo(walletType, { cardanoWalletInfo, eip6963WalletInfo });
  const [view, setView] = useState<DrawerView>({ type: "wallets" });
  const needsInputAssetWallet = !!inputAssetChain && !checkIfChainConnected(inputAssetChain);

  const handleConnectWallet = useCallback(async () => {
    const { confirmed } = await showModal(
      needsInputAssetWallet && inputAssetChain ? (
        <WalletConnectDialog requiredChain={inputAssetChain} requiredFor="input" />
      ) : (
        <WalletConnectDialog />
      ),
    );
    if (confirmed) void refreshBalances();
  }, [inputAssetChain, needsInputAssetWallet, refreshBalances]);

  const { chains, totalUsd, walletCount } = useMemo(() => {
    const chainRank = (chain: Chain) => {
      const index = API_SUPPORTED_CHAINS.indexOf(chain as (typeof API_SUPPORTED_CHAINS)[number]);
      return index === -1 ? API_SUPPORTED_CHAINS.length : index;
    };

    const summaries: ChainSummary[] = Array.from(balancesByChain.entries()).map(([chain, balances]) => ({
      address: balances[0]?.wallet?.address ?? "",
      balances,
      chain,
      usd: balances.reduce((sum, { balance }) => sum + (getBalanceUsd(balance, pricesByTokenId) ?? 0), 0),
      walletType: getWalletType(balances),
    }));
    summaries.sort((a, b) => b.usd - a.usd || chainRank(a.chain) - chainRank(b.chain));

    return {
      chains: summaries,
      totalUsd: summaries.reduce((sum, { usd }) => sum + usd, 0),
      walletCount: new Set(summaries.map(({ walletType }) => walletType)).size,
    };
  }, [balancesByChain, pricesByTokenId]);

  const pickAsset = (asset: string) => modal.resolve({ confirmed: true, data: asset });

  const viewSummary = view.type === "wallets" ? undefined : chains.find(({ chain }) => chain === view.chain);

  const renderChainView = () => {
    if (!walletEnabled || view.type === "wallets") return null;

    const { chain } = view;
    const openChain = () => setView({ chain, type: "chain" });

    if (view.type === "send") {
      return (
        <SendFlow
          address={view.address}
          balances={viewSummary?.balances ?? []}
          chain={chain}
          initialAsset={view.asset}
          onExit={openChain}
          walletName={view.walletName}
          walletType={view.walletType}
        />
      );
    }

    if (view.type === "more-action") {
      const action = getMoreAction(view.actionId);
      if (!action) return null;

      return (
        <action.Screen
          balances={viewSummary?.balances ?? []}
          chain={chain}
          onBack={() => setView({ chain, type: "more" })}
          onExit={openChain}
        />
      );
    }

    if (view.type === "more") {
      return (
        <ChainMoreView
          chain={chain}
          onBack={openChain}
          onOpenAction={(actionId) => setView({ actionId, chain, type: "more-action" })}
        />
      );
    }

    if (!viewSummary?.balances.length) return null;

    const { address, balances: viewBalances, usd: chainUsd, walletType } = viewSummary;
    const walletInfo = discoveredInfo(walletType);

    if (view.type === "receive") return <ReceiveView address={address} chain={chain} onBack={openChain} />;

    return (
      <ChainHome
        address={address}
        balances={viewBalances}
        chain={chain}
        discoveredInfo={walletInfo}
        onBack={() => setView({ type: "wallets" })}
        onMore={() => setView({ chain, type: "more" })}
        onReceive={() => setView({ chain, type: "receive" })}
        onSend={(asset) =>
          setView({ address, asset, chain, type: "send", walletName: walletLabel(walletType, walletInfo), walletType })
        }
        onSwap={pickAsset}
        totalUsd={chainUsd}
        walletType={walletType}
      />
    );
  };

  return (
    <Sheet {...modal}>
      <SheetContent className="sk-ui-flex sk-ui-flex-col sm:sk-ui-px-6 sm:sk-ui-pt-5 sm:sk-ui-pb-6" hideClose>
        {renderChainView() ?? (
          <WalletsHome
            chains={chains}
            discoveredInfo={discoveredInfo}
            isRefreshing={isRefreshingBalances}
            onConnect={handleConnectWallet}
            onDisconnect={() => {
              disconnectWallet();
              modal.resolve({ confirmed: true, data: undefined });
            }}
            onOpenChain={walletEnabled ? (chain) => setView({ chain, type: "chain" }) : undefined}
            onPickAsset={pickAsset}
            onRefresh={() => void refreshBalances()}
            totalUsd={totalUsd}
            walletCount={walletCount}
            walletLabel={(walletType) => walletLabel(walletType, discoveredInfo(walletType))}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
