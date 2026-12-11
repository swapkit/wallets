"use client";

import { CircleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../../../lib/utils";
import { NOTICE_TONE_SURFACE, Notice, type NoticeTone } from "../../../components/ui/notice";

export function StatusMessage({
  icon: Icon,
  tone,
  title,
  text,
}: {
  icon: LucideIcon;
  tone: NoticeTone;
  title: string;
  text: ReactNode;
}) {
  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-3 sk-ui-pt-6 sk-ui-text-center">
      <span
        className={cn(
          "sk-ui-relative sk-ui-flex sk-ui-size-16 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-full",
          NOTICE_TONE_SURFACE[tone],
        )}>
        <Icon className="sk-ui-size-[26px]" />
      </span>
      <h3 className="sk-ui-m-0 sk-ui-mt-1 sk-ui-font-semibold sk-ui-text-xl sk-ui-leading-7">{title}</h3>
      <p className="sk-ui-m-0 sk-ui-max-w-[300px] sk-ui-break-words sk-ui-text-muted-foreground sk-ui-text-sm">
        {text}
      </p>
    </div>
  );
}

export function FormNotice({ tone, children }: { tone: "error" | "warning"; children: ReactNode }) {
  return (
    <Notice icon={CircleAlert} role="note" tone={tone} variant="filled">
      <span className="sk-ui-min-w-0 sk-ui-break-words">{children}</span>
    </Notice>
  );
}
