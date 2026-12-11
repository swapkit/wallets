"use client";

import { CheckIcon, ChevronDownIcon, ListFilterIcon, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "../../../lib/utils";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export type FilterOption<T extends string> = { value: T; label: string; icon?: LucideIcon | null; iconClass?: string };

export function FilterDropdown<T extends string>({
  label,
  title,
  options,
  selected,
  onChange,
  align = "start",
  contentClassName,
}: {
  label: string;
  title: string;
  options: readonly FilterOption<T>[];
  selected: readonly T[];
  onChange: (next: T[]) => void;
  align?: "start" | "end";
  contentClassName?: string;
}) {
  const [open, setOpen] = useState(false);

  const toggle = (value: T, checked: boolean) => {
    onChange(checked ? [...selected, value] : selected.filter((item) => item !== value));
  };

  return (
    <DropdownMenu modal={false} onOpenChange={setOpen} open={open}>
      <DropdownMenuTrigger asChild>
        <Button
          className={cn(
            "sk-ui-h-8 sk-ui-gap-1.5 sk-ui-border sk-ui-border-transparent sk-ui-px-2.5 sk-ui-text-foreground sk-ui-text-xs",
            selected.length > 0 && "sk-ui-border-accent/40 sk-ui-bg-bg-active",
          )}
          size="sm"
          variant="ghost">
          <ListFilterIcon className="sk-ui-size-4" />
          <span>{label}</span>
          <span className="sk-ui-inline-block sk-ui-min-w-[1.25rem] sk-ui-text-center sk-ui-tabular-nums sk-ui-text-muted-foreground">
            {selected.length === 0 ? "All" : selected.length}
          </span>
          <ChevronDownIcon
            className={cn("sk-ui-size-3 sk-ui-transition-transform sk-ui-duration-200", open && "sk-ui-rotate-180")}
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align={align} className={contentClassName}>
        <div className="sk-ui-flex sk-ui-items-center sk-ui-justify-between sk-ui-gap-4 sk-ui-px-3 sk-ui-pt-2.5 sk-ui-pb-1">
          <span className="sk-ui-text-[11px] sk-ui-font-semibold sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
            {title}
            {selected.length > 0 ? ` · ${selected.length}` : ""}
          </span>
          {selected.length > 0 && (
            <button
              className="sk-ui-cursor-pointer sk-ui-text-[11px] sk-ui-font-medium sk-ui-text-muted-foreground hover:sk-ui-text-foreground"
              onClick={() => onChange([])}
              type="button">
              Clear
            </button>
          )}
        </div>
        <div className="sk-ui-flex sk-ui-max-h-72 sk-ui-flex-col sk-ui-gap-0.5 sk-ui-overflow-auto sk-ui-p-2">
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <DropdownMenuCheckboxItem
                checked={selected.includes(option.value)}
                key={option.value}
                onCheckedChange={(checked) => toggle(option.value, checked)}
                onSelect={(event) => event.preventDefault()}>
                {Icon ? (
                  <Icon
                    className={cn("sk-ui-size-3 sk-ui-shrink-0", option.iconClass ?? "sk-ui-text-muted-foreground")}
                  />
                ) : null}
                <span className="sk-ui-flex-1 sk-ui-truncate sk-ui-text-foreground">{option.label}</span>
                <DropdownMenuItemIndicator>
                  <CheckIcon className="sk-ui-size-3.5 sk-ui-shrink-0 sk-ui-text-accent" />
                </DropdownMenuItemIndicator>
              </DropdownMenuCheckboxItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
