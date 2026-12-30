"use client";

import type { ReactNode } from "react";
import { cn } from "../../../../lib/utils";
import { Input } from "../../../components/ui/input";

export function NearNameInput({
  id,
  value,
  issue,
  help,
  autoFocus,
  onChange,
}: {
  id: string;
  value: string;
  issue: string | null;
  help?: ReactNode;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  const describedBy = issue || help ? `${id}-help` : undefined;

  return (
    <>
      <div className="sk-ui-relative">
        <Input
          aria-describedby={describedBy}
          aria-invalid={issue !== null}
          autoCapitalize="none"
          autoComplete="off"
          autoFocus={autoFocus}
          className={cn("sk-ui-h-11 sk-ui-pr-14 sk-ui-font-mono", issue && "sk-ui-border-error-foreground")}
          id={id}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          placeholder="name"
          spellCheck={false}
          value={value}
          variant="filled"
        />
        <span className="sk-ui-pointer-events-none sk-ui-absolute sk-ui-inset-y-0 sk-ui-right-3 sk-ui-flex sk-ui-items-center sk-ui-font-mono sk-ui-text-muted-foreground sk-ui-text-sm">
          .near
        </span>
      </div>
      {issue ? (
        <span className="sk-ui-text-error-foreground sk-ui-text-xs" id={describedBy} role="alert">
          {issue}
        </span>
      ) : (
        help && (
          <span className="sk-ui-break-all sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4" id={describedBy}>
            {help}
          </span>
        )
      )}
    </>
  );
}
