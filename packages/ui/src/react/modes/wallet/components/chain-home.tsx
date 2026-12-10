"use client";

import { Chain, type WalletOption } from "@swapkit/helpers";
import { ArrowDown, ArrowDownUp, ArrowUp, Ellipsis } from "lucide-react";
import { formatCurrency } from "../../../../lib/utils";
import { AssetIcon } from "../../../components/simple/asset-icon";
import { ChainIcon } from "../../../components/simple/chain-icon";
import { useTokenPrices } from "../../../hooks/use-token-prices";
import { getBalanceUsd } from "../../../lib/balance";
import { getChainName } from "../../../lib/chain-catalog";
import { formatTokenAmountExact, formatTokenAmountWithTicker } from "../../../lib/format-token-amount-exact";
import type { BalanceDetails, DiscoveredWalletInfo } from "../../../types";
import { canSendOnChain } from "../lib/send-validation";
import { pickSwapInputAsset } from "../lib/swap-input-asset";
import { useMoreActions } from "../more-actions";
import { AleoShieldedRow } from "./aleo-shielded-row";
import { CopyAddressButton } from "./copy-address-button";
import { DerivationNote, useChainDerivation } from "./derivation-note";
import { DrawerScreen, Hero, QuickAction, QuickActions, TokenMedia } from "./drawer-layout";
import { MediaRow, RowGroup, UsdAmount } from "./drawer-rows";
import { WalletBadge } from "./wallet-badge";

export function ChainHome({
  address,
  chain,
  balances,
  walletType,
  discoveredInfo,
  onBack,
  onMore,
  onReceive,
  onSend,
  onSwap,
  totalUsd,
}: {
  address: string;
  chain: Chain;
  balances: BalanceDetails[];
  walletType: WalletOption | null;
  discoveredInfo: DiscoveredWalletInfo | null;
  onBack: () => void;
  onMore: () => void;
  onReceive: () => void;
  onSend: (asset?: string) => void;
  onSwap: (asset: string) => void;
  totalUsd: number;
}) {
  const { pricesByTokenId } = useTokenPrices();
  const derivation = useChainDerivation()(chain);
  const hasMoreActions = useMoreActions(chain).length > 0;
  const gasBalance = balances.find(({ balance }) => balance.isGasAsset)?.balance;
  const usdOf = (balance: BalanceDetails["balance"]) => getBalanceUsd(balance, pricesByTokenId);
  const canSend = canSendOnChain(chain) && balances.length > 0;
  const swapAsset = pickSwapInputAsset({
    balances: balances.map(({ balance }) => balance),
    chain,
    usdOf: (balance) => usdOf(balance) ?? 0,
  });

  return (
    <DrawerScreen onBack={onBack} title={getChainName(chain)}>
      <Hero
        amount={gasBalance ? formatTokenAmountWithTicker(gasBalance) : formatCurrency(totalUsd)}
        chip={
          address ? (
            <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-1.5">
              <CopyAddressButton address={address} variant="chip" />
              {derivation && <DerivationNote className="sk-ui-text-xs" derivation={derivation} />}
            </div>
          ) : null
        }
        media={
          <TokenMedia
            badge={<WalletBadge discoveredInfo={discoveredInfo} walletType={walletType} />}
            size="lg"
            src={<ChainIcon chain={chain} className="sk-ui-size-12" />}
          />
        }
        sub={gasBalance ? formatCurrency(totalUsd) : undefined}
      />

      <QuickActions>
        {canSend && <QuickAction icon={ArrowUp} label="Send" onClick={() => onSend()} primary />}
        <QuickAction icon={ArrowDown} label="Receive" onClick={onReceive} primary={!canSend} />
        {swapAsset && <QuickAction icon={ArrowDownUp} label="Swap" onClick={() => onSwap(swapAsset)} />}
        {hasMoreActions && <QuickAction icon={Ellipsis} label="More" onClick={onMore} />}
      </QuickActions>

      {chain === Chain.Aleo && !!address && <AleoShieldedRow address={address} key={address} variant="row" />}

      {balances.length > 1 && (
        <RowGroup title="Assets">
          {balances.map(({ balance, identifier }) => (
            <MediaRow
              amount={formatTokenAmountExact(balance)}
              amountSub={<UsdAmount usd={usdOf(balance)} />}
              key={identifier}
              media={<AssetIcon asset={balance.toString()} className="sk-ui-size-9" />}
              onClick={canSend ? () => onSend(balance.toString()) : undefined}
              sub={balance.isGasAsset ? "Network coin" : "Token"}
              title={balance.ticker}
            />
          ))}
        </RowGroup>
      )}
    </DrawerScreen>
  );
}
