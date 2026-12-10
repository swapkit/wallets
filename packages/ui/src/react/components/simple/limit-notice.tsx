"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Notice } from "../ui/notice";

const TONES = { error: "error", neutral: "muted", warning: "warning" } as const;

export function LimitNotice({
  body,
  icon,
  title,
  tone,
}: {
  body: ReactNode;
  icon: LucideIcon;
  title?: ReactNode;
  tone: keyof typeof TONES;
}) {
  return (
    <Notice icon={icon} tone={TONES[tone]}>
      <div className="sk-ui-flex sk-ui-min-w-0 sk-ui-flex-col sk-ui-gap-1">
        {title && <span className="sk-ui-font-medium sk-ui-text-foreground sk-ui-text-xs">{title}</span>}
        <span className="sk-ui-text-muted-foreground sk-ui-text-xs">{body}</span>
      </div>
    </Notice>
  );
}
