"use client";

import { cn } from "../../../lib/utils";
import { SwapAmountInput } from "../composable/swap-amount-input";
import { SwapAssetItem } from "../composable/swap-asset-item";

export function ConfirmAssetRow({
  asset,
  amount,
  amountUSD,
  className,
}: {
  asset: string | null | undefined;
  amount: string;
  amountUSD: string | undefined;
  className?: string;
}) {
  return (
    <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-2">
      <SwapAssetItem asset={asset} className={className} />

      <SwapAmountInput
        amount={amount}
        className={cn("[&_input]:!sk-ui-opacity-100 [&_input]:!sk-ui-cursor-text", className)}
        disabled
        formattedAmountUSD={amountUSD}
      />
    </div>
  );
}
