"use client";

import { ChevronRight } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn, formatCurrency } from "../../../../lib/utils";
import { FOCUS_RING } from "../../../components/ui/focus-ring";
import { Skeleton } from "../../../components/ui/skeleton";

type RowButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "onClick" | "type">;

export function InteractiveRow({
  as: Static = "div",
  buttonClassName,
  buttonProps,
  children,
  className,
  label,
  onClick,
}: {
  as?: "div" | "span";
  buttonClassName?: string;
  buttonProps?: RowButtonProps;
  children: ReactNode;
  className: string;
  label?: string;
  onClick?: () => void;
}) {
  if (!onClick) return <Static className={className}>{children}</Static>;

  return (
    <button
      aria-label={label}
      className={cn(className, buttonClassName, "hover:sk-ui-bg-bg-hover", FOCUS_RING)}
      onClick={onClick}
      type="button"
      {...buttonProps}>
      {children}
    </button>
  );
}

export function RowChevron({ className }: { className?: string }) {
  return <ChevronRight className={cn("sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-muted-foreground", className)} />;
}

export function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "sk-ui-flex sk-ui-size-[18px] sk-ui-shrink-0 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-full sk-ui-border-2",
        checked ? "sk-ui-border-accent" : "sk-ui-border-muted-foreground",
      )}>
      {checked && <span className="sk-ui-size-2 sk-ui-rounded-full sk-ui-bg-accent" />}
    </span>
  );
}

export function UsdAmount({ usd }: { usd: number | null }) {
  return (
    <Skeleton className="sk-ui-h-4 sk-ui-rounded-md" isLoading={usd === null}>
      {formatCurrency(usd ?? 0)}
    </Skeleton>
  );
}

function AmountColumn({ amount, sub, className }: { amount?: ReactNode; sub?: ReactNode; className: string }) {
  return (
    <span className={cn("sk-ui-flex sk-ui-min-w-0 sk-ui-shrink-0 sk-ui-flex-col sk-ui-items-end", className)}>
      {amount && <span className="sk-ui-max-w-full sk-ui-truncate sk-ui-font-medium">{amount}</span>}
      {sub && (
        <span className="sk-ui-max-w-full sk-ui-truncate sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
          {sub}
        </span>
      )}
    </span>
  );
}

export function RowGroup({ title, card, children }: { title?: ReactNode; card?: boolean; children: ReactNode }) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
      {title && (
        <h3 className="sk-ui-m-0 sk-ui-font-medium sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
          {title}
        </h3>
      )}
      <div
        className={cn(
          "sk-ui-flex sk-ui-flex-col sk-ui-divide-y sk-ui-divide-border sk-ui-overflow-hidden sk-ui-bg-bg-surface",
          card ? "sk-ui-rounded-card" : "sk-ui-rounded-lg",
        )}>
        {children}
      </div>
    </div>
  );
}

const ROW =
  "sk-ui-flex sk-ui-w-full sk-ui-items-center sk-ui-gap-3 sk-ui-p-3.5 sk-ui-text-left sk-ui-text-foreground sk-ui-text-sm";
const ROW_BUTTON = "sk-ui-border-0 sk-ui-bg-transparent";

export function Row({
  value,
  extra,
  strong,
  onClick,
  trailing,
  buttonProps,
}: {
  value: ReactNode;
  extra?: ReactNode;
  strong?: boolean;
  onClick?: () => void;
  trailing?: ReactNode;
  buttonProps?: RowButtonProps;
}) {
  return (
    <InteractiveRow buttonClassName={ROW_BUTTON} buttonProps={buttonProps} className={ROW} onClick={onClick}>
      <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col">
        <span className={cn("sk-ui-break-all", strong && "sk-ui-font-medium")}>{value}</span>
      </span>
      {extra && <span className="sk-ui-shrink-0 sk-ui-text-muted-foreground">{extra}</span>}
      {trailing}
      {onClick && !trailing && <RowChevron />}
    </InteractiveRow>
  );
}

function RowSub({ sub, action }: { sub?: ReactNode; action?: ReactNode }) {
  if (!action) {
    return sub ? (
      <span className="sk-ui-truncate sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">{sub}</span>
    ) : null;
  }

  return (
    <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-wrap sk-ui-items-center sk-ui-gap-x-1 sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
      {sub && <span className="sk-ui-min-w-0 sk-ui-truncate">{sub}</span>}
      <span className="sk-ui-relative sk-ui-z-10 sk-ui-flex sk-ui-shrink-0">{action}</span>
    </span>
  );
}

const STRETCHED_ROW_BUTTON =
  "sk-ui-block sk-ui-w-full sk-ui-truncate sk-ui-border-0 sk-ui-bg-transparent sk-ui-p-0 sk-ui-text-left sk-ui-font-medium sk-ui-text-foreground focus-visible:sk-ui-outline-none after:sk-ui-absolute after:sk-ui-inset-0 after:sk-ui-content-[''] focus-visible:after:sk-ui-ring-2 focus-visible:after:sk-ui-ring-inset focus-visible:after:sk-ui-ring-ring";

export function MediaRow({
  media,
  title,
  sub,
  subAction,
  amount,
  amountSub,
  label,
  chevron = true,
  note,
  onClick,
}: {
  media: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  subAction?: ReactNode;
  note?: ReactNode;
  amount?: ReactNode;
  amountSub?: ReactNode;
  label?: string;
  chevron?: boolean;
  onClick?: () => void;
}) {
  const trailing = (
    <>
      <AmountColumn amount={amount} className="sk-ui-max-w-[55%]" sub={amountSub} />
      {onClick && chevron && <RowChevron />}
    </>
  );

  if (onClick && subAction) {
    return (
      <div className={cn(ROW, "sk-ui-relative hover:sk-ui-bg-bg-hover")}>
        {media}
        <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col">
          <button aria-label={label} className={STRETCHED_ROW_BUTTON} onClick={onClick} type="button">
            {title}
          </button>
          <RowSub action={subAction} sub={sub} />
          {note && <span className="sk-ui-relative sk-ui-z-10 sk-ui-flex">{note}</span>}
        </span>
        {trailing}
      </div>
    );
  }

  return (
    <InteractiveRow buttonClassName={ROW_BUTTON} className={ROW} label={label} onClick={onClick}>
      {media}
      <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-1 sk-ui-flex-col">
        <span className="sk-ui-truncate sk-ui-font-medium">{title}</span>
        <RowSub action={subAction} sub={sub} />
        {note}
      </span>
      {trailing}
    </InteractiveRow>
  );
}

export function NestedRows({ children }: { children: ReactNode }) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-pr-3.5 sk-ui-pb-2.5 sk-ui-pl-[62px] empty:sk-ui-hidden">
      {children}
    </div>
  );
}

const NESTED_ROW =
  "sk-ui-relative sk-ui--mx-2 sk-ui-flex sk-ui-min-h-11 sk-ui-items-center sk-ui-gap-2.5 sk-ui-rounded-md sk-ui-border-0 sk-ui-bg-transparent sk-ui-py-[7px] sk-ui-pr-9 sk-ui-pl-2 sk-ui-text-left sk-ui-text-[13px] sk-ui-text-foreground sk-ui-leading-5 before:sk-ui-pointer-events-none before:sk-ui-absolute before:sk-ui-inset-x-2 before:sk-ui-top-0 before:sk-ui-h-px before:sk-ui-bg-border before:sk-ui-opacity-60 before:sk-ui-content-[''] first:before:sk-ui-hidden";

export function NestedRow({
  media,
  title,
  amount,
  amountSub,
  label,
  onClick,
}: {
  media?: ReactNode;
  title: ReactNode;
  amount?: ReactNode;
  amountSub?: ReactNode;
  label?: string;
  onClick?: () => void;
}) {
  return (
    <InteractiveRow className={NESTED_ROW} label={label} onClick={onClick}>
      {media}
      <span
        className={cn(
          "sk-ui-min-w-0 sk-ui-flex-1 sk-ui-truncate",
          media ? "sk-ui-font-medium" : "sk-ui-text-muted-foreground",
        )}>
        {title}
      </span>
      {(amount || amountSub) && <AmountColumn amount={amount} className="sk-ui-max-w-[60%]" sub={amountSub} />}
    </InteractiveRow>
  );
}
