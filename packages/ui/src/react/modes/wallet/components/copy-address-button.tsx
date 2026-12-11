"use client";

import { Check, Copy } from "lucide-react";
import { cn } from "../../../../lib/utils";
import { ActionChip } from "../../../components/ui/action-chip";
import { FOCUS_RING } from "../../../components/ui/focus-ring";
import { useCopyToClipboard } from "../../../hooks/use-copy-to-clipboard";
import { truncateMiddle } from "../../../lib/truncate";

export function CopyAddressButton({ address, variant }: { address: string; variant: "chip" | "full" | "inline" }) {
  const { copied, copy } = useCopyToClipboard(address, { errorMessage: "Failed to copy address" });
  const label = copied ? "Address copied" : `Copy address ${address}`;

  if (variant === "inline") {
    return (
      <button
        aria-label={label}
        className={cn(
          "sk-ui-inline-flex sk-ui-cursor-pointer sk-ui-items-center sk-ui-gap-1 sk-ui-rounded-sm sk-ui-border-0 sk-ui-bg-transparent sk-ui-p-0 sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4 hover:sk-ui-text-foreground",
          FOCUS_RING,
        )}
        onClick={copy}
        type="button">
        {copied ? (
          <span
            aria-live="polite"
            className="sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1 sk-ui-font-medium sk-ui-text-success-foreground">
            <Check aria-hidden="true" className="sk-ui-size-3" />
            Copied
          </span>
        ) : (
          <>
            {truncateMiddle(address, { end: 4, start: 5 })}
            <Copy aria-hidden="true" className="sk-ui-size-3" />
          </>
        )}
      </button>
    );
  }

  if (variant === "chip") {
    return (
      <ActionChip aria-label={label} mono onClick={copy}>
        {truncateMiddle(address, { end: 5, start: 5 })}
        {copied ? (
          <span
            aria-live="polite"
            className="sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1 sk-ui-font-sans sk-ui-font-medium sk-ui-text-success-foreground">
            <Check aria-hidden="true" className="sk-ui-size-3" />
            Copied
          </span>
        ) : (
          <Copy aria-hidden="true" className="sk-ui-size-3" />
        )}
      </ActionChip>
    );
  }

  return (
    <>
      <button
        aria-label={label}
        className={cn(
          "sk-ui-flex sk-ui-max-w-[306px] sk-ui-cursor-pointer sk-ui-items-center sk-ui-gap-1.5 sk-ui-rounded-lg sk-ui-border-0 sk-ui-bg-transparent sk-ui-px-2 sk-ui-py-1 sk-ui-font-mono sk-ui-text-foreground sk-ui-text-sm sk-ui-leading-[22px] hover:sk-ui-bg-bg-hover",
          FOCUS_RING,
        )}
        onClick={copy}
        type="button">
        <span className="sk-ui-min-w-0 sk-ui-flex-1 sk-ui-break-all sk-ui-text-center">{address}</span>
        {copied ? (
          <Check aria-hidden="true" className="sk-ui-size-3.5 sk-ui-shrink-0 sk-ui-text-success-foreground" />
        ) : (
          <Copy aria-hidden="true" className="sk-ui-size-3.5 sk-ui-shrink-0 sk-ui-text-muted-foreground" />
        )}
      </button>
      <span
        aria-live="polite"
        className="sk-ui-h-4 sk-ui-font-medium sk-ui-text-success-foreground sk-ui-text-xs sk-ui-leading-4">
        {copied && "Copied"}
      </span>
    </>
  );
}
