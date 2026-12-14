"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "../../../lib/utils";

export type NoticeTone = "info" | "success" | "warning" | "error" | "muted";

export const NOTICE_TONE_SURFACE: Record<NoticeTone, string> = {
  error: "sk-ui-bg-error sk-ui-text-error-foreground",
  info: "sk-ui-bg-info sk-ui-text-info-foreground",
  muted: "sk-ui-bg-bg-surface sk-ui-text-muted-foreground",
  success: "sk-ui-bg-success sk-ui-text-success-foreground",
  warning: "sk-ui-bg-warning sk-ui-text-warning-foreground",
};

const NOTICE_TONE_TEXT: Record<NoticeTone, string> = {
  error: "sk-ui-text-error-foreground",
  info: "sk-ui-text-info-foreground",
  muted: "sk-ui-text-muted-foreground",
  success: "sk-ui-text-success-foreground",
  warning: "sk-ui-text-warning-foreground",
};

const noticeVariants = cva("sk-ui-flex sk-ui-items-start sk-ui-gap-2 sk-ui-p-3", {
  defaultVariants: { variant: "outline" },
  variants: {
    variant: {
      filled: "sk-ui-rounded-control sk-ui-text-[13px] sk-ui-leading-[18px]",
      outline: "sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-bg-card",
    },
  },
});

export function Notice({
  children,
  className,
  icon: Icon,
  tone,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof noticeVariants> & { icon: LucideIcon; tone: NoticeTone }) {
  const filled = variant === "filled";

  return (
    <div className={cn(noticeVariants({ variant }), filled && NOTICE_TONE_SURFACE[tone], className)} {...props}>
      <Icon className={cn("sk-ui-mt-px sk-ui-size-4 sk-ui-shrink-0", !filled && NOTICE_TONE_TEXT[tone])} />
      {children}
    </div>
  );
}
