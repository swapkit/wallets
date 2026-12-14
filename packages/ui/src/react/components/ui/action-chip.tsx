"use client";

import type * as React from "react";
import { cn } from "../../../lib/utils";
import { FOCUS_RING } from "./focus-ring";

export function ActionChip({
  className,
  mono,
  onClick,
  ...props
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type"> & { mono?: boolean }) {
  return (
    <button
      className={cn(
        "sk-ui-inline-flex sk-ui-h-7 sk-ui-items-center sk-ui-gap-1.5 sk-ui-rounded-lg sk-ui-border-0 sk-ui-bg-bg-surface sk-ui-px-2.5 sk-ui-text-muted-foreground sk-ui-text-xs hover:sk-ui-text-foreground disabled:sk-ui-opacity-50",
        mono && "sk-ui-font-mono",
        FOCUS_RING,
        className,
      )}
      disabled={!onClick}
      onClick={onClick}
      type="button"
      {...props}
    />
  );
}
