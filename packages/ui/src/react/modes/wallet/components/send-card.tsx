"use client";

import type { ReactNode } from "react";
import { cn } from "../../../../lib/utils";
import { FOCUS_RING } from "../../../components/ui/focus-ring";
import { InteractiveRow, RowChevron } from "./drawer-rows";

export function SendCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sk-ui-flex sk-ui-flex-col sk-ui-gap-3 sk-ui-rounded-card sk-ui-bg-bg-surface sk-ui-px-4 sk-ui-py-3.5",
        className,
      )}>
      {children}
    </div>
  );
}

export function CardLine({
  label,
  note,
  value,
  onClick,
}: {
  label: string;
  note?: string;
  value: ReactNode;
  onClick?: () => void;
}) {
  return (
    <InteractiveRow
      buttonClassName="sk-ui--mx-2 sk-ui--my-1 sk-ui-w-[calc(100%+16px)] sk-ui-rounded-lg sk-ui-border-0 sk-ui-bg-transparent sk-ui-px-2 sk-ui-py-1 sk-ui-text-left"
      className="sk-ui-flex sk-ui-items-start sk-ui-justify-between sk-ui-gap-4 sk-ui-text-foreground sk-ui-text-sm sk-ui-leading-5"
      onClick={onClick}>
      <span className="sk-ui-shrink-0 sk-ui-text-muted-foreground">{label}</span>
      <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-items-start sk-ui-gap-1">
        <span className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-col sk-ui-items-end sk-ui-text-right">
          <span className="sk-ui-max-w-full sk-ui-break-words">{value}</span>
          {note && <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">{note}</span>}
        </span>
        {onClick && <RowChevron className="sk-ui-mt-0.5" />}
      </span>
    </InteractiveRow>
  );
}

export function CardField({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1">
      <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">{label}</span>
      <span
        className={cn(
          "sk-ui-break-all sk-ui-text-foreground sk-ui-text-sm sk-ui-leading-5",
          mono && "sk-ui-font-mono sk-ui-text-xs sk-ui-leading-[18px]",
        )}>
        {children}
      </span>
    </div>
  );
}

export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      className={cn(
        "sk-ui-rounded-md sk-ui-border-0 sk-ui-bg-transparent sk-ui-px-1.5 sk-ui-py-0.5 sk-ui-text-[13px] sk-ui-text-muted-foreground sk-ui-leading-5 hover:sk-ui-text-foreground",
        FOCUS_RING,
      )}
      onClick={onClick}
      type="button">
      {children}
    </button>
  );
}
