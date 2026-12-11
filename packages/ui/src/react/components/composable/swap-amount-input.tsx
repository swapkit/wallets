import { Loader2Icon } from "lucide-react";
import { cn } from "../../../lib/utils";
import { parseAmountInput, preventInvalidAmountInput } from "../../lib/amount-input";
import { shortenAmountDecimals } from "../../lib/max-amount";
import { Input } from "../ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

export function SwapAmountInput({
  amount,
  setAmount,
  isLoading,
  isMaxAmount = false,
  formattedAmountUSD,
  disabled = false,
  className,
}: {
  amount: string | null | undefined;
  formattedAmountUSD: string | undefined;
  isLoading?: boolean;
  isMaxAmount?: boolean;
  disabled?: boolean;
  className?: string;
  setAmount?: (amount: string) => void;
}) {
  const displayAmount = isMaxAmount && amount ? shortenAmountDecimals(amount) : amount;

  return (
    <div className={cn("sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-items-end", className)}>
      {/* The tooltip stays mounted in both modes so the focused input is never remounted. */}
      <Tooltip open={isMaxAmount ? undefined : false}>
        <TooltipTrigger asChild>
          <Input
            className="sk-ui--mr-3 !sk-ui-shadow-none !sk-ui-border-0 !sk-ui-ring-0 !sk-ui-ring-offset-0 sk-ui-bg-transparent sk-ui-text-end sk-ui-font-medium sk-ui-text-2xl"
            disabled={disabled}
            inputMode="decimal"
            onBeforeInput={preventInvalidAmountInput}
            onChange={(e) => {
              const next = parseAmountInput(e.target.value);
              if (next !== null) setAmount?.(next);
            }}
            placeholder="0.00"
            type="text"
            value={displayAmount ?? "0.00"}
          />
        </TooltipTrigger>

        <TooltipContent align="end" alignOffset={12} side="top">
          {amount}
        </TooltipContent>
      </Tooltip>

      <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-1">
        {isLoading && <Loader2Icon className="sk-ui-size-3.5 sk-ui-animate-spin" />}

        <span className="sk-ui-text-muted-foreground sk-ui-text-sm">{formattedAmountUSD}</span>
      </div>
    </div>
  );
}
