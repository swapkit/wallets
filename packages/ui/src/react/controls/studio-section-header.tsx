"use client";

import { ChevronRightIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export function StudioSectionHeader({
  icon: Icon,
  title,
  titleClassName,
  status,
  statusClassName,
  expanded,
  onToggle,
}: {
  icon: LucideIcon;
  title: ReactNode;
  titleClassName?: string;
  status: ReactNode;
  statusClassName?: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-expanded={expanded}
      className="sk-ui-flex sk-ui-w-full sk-ui-items-center sk-ui-gap-2 sk-ui-rounded-md sk-ui-bg-transparent sk-ui-px-1 sk-ui-py-1.5 sk-ui-text-left sk-ui-text-sm sk-ui-text-muted-foreground sk-ui-transition-colors hover:sk-ui-text-foreground focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring"
      onClick={onToggle}
      type="button">
      <Icon className="sk-ui-w-4 sk-ui-h-4 sk-ui-shrink-0" />
      <span className={titleClassName}>{title}</span>
      <span className={cn("sk-ui-ml-auto sk-ui-text-xs", statusClassName)}>{status}</span>
      <ChevronRightIcon
        className={cn(
          "sk-ui-w-4 sk-ui-h-4 sk-ui-shrink-0 sk-ui-transition-transform sk-ui-duration-150",
          expanded && "sk-ui-rotate-90",
        )}
      />
    </button>
  );
}
