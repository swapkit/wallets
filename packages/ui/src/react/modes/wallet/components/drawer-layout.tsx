"use client";

import { ChevronLeft, type LucideIcon, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../../../lib/utils";
import { Button, buttonVariants } from "../../../components/ui/button";
import { SheetClose, SheetDescription, SheetTitle } from "../../../components/ui/sheet";

export function DrawerScreen({
  title,
  onBack,
  children,
  footer,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="sk-ui-flex sk-ui-min-h-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-gap-6">
      <div className="sk-ui-flex sk-ui-shrink-0 sk-ui-items-center sk-ui-gap-2">
        {onBack ? (
          <Button aria-label="Back" onClick={onBack} size="icon-sm" variant="ghost-strong">
            <ChevronLeft className="sk-ui-size-5" />
          </Button>
        ) : (
          <span className="sk-ui-w-8 sk-ui-shrink-0" />
        )}

        <SheetTitle className="sk-ui-flex-1 sk-ui-truncate sk-ui-text-center sk-ui-font-semibold sk-ui-text-base sk-ui-leading-6">
          {title}
        </SheetTitle>
        <SheetDescription className="sk-ui-sr-only">{title}</SheetDescription>

        <SheetClose aria-label="Close" className={cn(buttonVariants({ size: "icon-sm", variant: "ghost" }))}>
          <X className="sk-ui-size-[18px]" />
        </SheetClose>
      </div>

      <div className="sk-ui--mx-1 sk-ui-flex sk-ui-min-h-0 sk-ui-flex-1 sk-ui-flex-col sk-ui-gap-6 sk-ui-overflow-y-auto sk-ui-px-1 sk-ui-pb-1 [&::-webkit-scrollbar]:sk-ui-hidden [scrollbar-width:none]">
        {children}
      </div>

      {footer && <div className="sk-ui-flex sk-ui-shrink-0 sk-ui-flex-col sk-ui-gap-2">{footer}</div>}
    </div>
  );
}

export function Hero({
  label,
  amount,
  sub,
  media,
  chip,
}: {
  label?: ReactNode;
  amount: ReactNode;
  sub?: ReactNode;
  media?: ReactNode;
  chip?: ReactNode;
}) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-1 sk-ui-text-center">
      {media && <div className="sk-ui-mb-2">{media}</div>}
      {label && <span className="sk-ui-text-muted-foreground sk-ui-text-sm">{label}</span>}
      <div className="sk-ui-max-w-full sk-ui-break-all sk-ui-font-semibold sk-ui-text-[32px] sk-ui-leading-[1.2] sk-ui-tracking-[-0.01em]">
        {amount}
      </div>
      {sub && <span className="sk-ui-text-muted-foreground sk-ui-text-sm">{sub}</span>}
      {chip && <div className="sk-ui-mt-2.5">{chip}</div>}
    </div>
  );
}

export function TokenMedia({ src, badge, size = "md" }: { src: ReactNode; badge?: ReactNode; size?: "md" | "lg" }) {
  return (
    <span className={cn("sk-ui-relative sk-ui-block sk-ui-shrink-0", size === "lg" ? "sk-ui-size-12" : "sk-ui-size-9")}>
      {src}
      {badge && (
        <span
          className={cn(
            "sk-ui-absolute sk-ui--right-1 sk-ui--bottom-1 sk-ui-flex sk-ui-items-center sk-ui-justify-center sk-ui-rounded-md sk-ui-border-2 sk-ui-border-background sk-ui-bg-bg-surface sk-ui-p-0.5",
            size === "lg" ? "sk-ui-size-5" : "sk-ui-size-[18px]",
          )}>
          {badge}
        </span>
      )}
    </span>
  );
}

export function QuickActions({ children }: { children: ReactNode }) {
  return <div className="sk-ui-flex sk-ui-justify-center">{children}</div>;
}

export function QuickAction({
  icon: Icon,
  label,
  onClick,
  primary,
  disabled,
  spin,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
  spin?: boolean;
}) {
  return (
    <button
      className="sk-ui-group sk-ui-flex sk-ui-w-1/4 sk-ui-min-w-0 sk-ui-flex-col sk-ui-items-center sk-ui-gap-2 sk-ui-border-0 sk-ui-bg-transparent sk-ui-px-1 sk-ui-py-0 sk-ui-text-center sk-ui-font-medium sk-ui-text-foreground sk-ui-text-xs sk-ui-leading-4 focus-visible:sk-ui-outline-none disabled:sk-ui-cursor-default disabled:sk-ui-opacity-50"
      disabled={disabled}
      onClick={onClick}
      type="button">
      <span
        className={cn(
          "sk-ui-flex sk-ui-size-12 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-full sk-ui-transition-colors group-focus-visible:sk-ui-ring-2 group-focus-visible:sk-ui-ring-ring",
          primary
            ? "sk-ui-bg-primary-button sk-ui-text-primary-button-foreground"
            : "sk-ui-bg-bg-surface sk-ui-text-foreground group-hover:sk-ui-bg-bg-hover",
        )}>
        <Icon className={cn("sk-ui-size-5", spin && "sk-ui-animate-spin")} />
      </span>
      {label}
    </button>
  );
}
