"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "../../../lib/utils";
import { useThemeStyle } from "../theme-style-context";
import { FOCUS_RING } from "./focus-ring";

const Select = SelectPrimitive.Root;

const SelectValue = SelectPrimitive.Value;

const SelectTrigger = ({
  children,
  className,
  ref,
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> & {
  ref?: React.Ref<React.ElementRef<typeof SelectPrimitive.Trigger>>;
}) => (
  <SelectPrimitive.Trigger
    className={cn(
      "sk-ui-flex sk-ui-h-10 sk-ui-w-full sk-ui-cursor-pointer sk-ui-items-center sk-ui-justify-between sk-ui-gap-2 sk-ui-rounded-md sk-ui-border sk-ui-border-input sk-ui-bg-background sk-ui-px-3 sk-ui-py-2 sk-ui-text-left sk-ui-text-sm sk-ui-text-foreground disabled:sk-ui-cursor-not-allowed disabled:sk-ui-opacity-50 data-[placeholder]:sk-ui-text-muted-foreground [&>span]:sk-ui-truncate",
      FOCUS_RING,
      className,
    )}
    ref={ref}
    {...props}>
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDownIcon className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-text-muted-foreground" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
);
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SCROLL_BUTTON_CLASS =
  "sk-ui-flex sk-ui-cursor-default sk-ui-items-center sk-ui-justify-center sk-ui-py-1 sk-ui-text-muted-foreground";

const SelectContent = ({
  children,
  className,
  ref,
  style,
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content> & {
  ref?: React.Ref<React.ElementRef<typeof SelectPrimitive.Content>>;
}) => {
  const themeStyle = useThemeStyle();

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        className={cn(
          "swapkit-ui-preflight sk-ui-relative sk-ui-z-50 sk-ui-max-h-[min(20rem,var(--radix-select-content-available-height))] sk-ui-min-w-[var(--radix-select-trigger-width)] sk-ui-overflow-hidden sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-bg-secondary sk-ui-text-foreground",
          className,
        )}
        position="popper"
        ref={ref}
        sideOffset={4}
        style={{ ...themeStyle, ...style }}
        {...props}>
        <SelectPrimitive.ScrollUpButton className={SCROLL_BUTTON_CLASS}>
          <ChevronUpIcon className="sk-ui-size-4" />
        </SelectPrimitive.ScrollUpButton>
        <SelectPrimitive.Viewport className="sk-ui-p-1">{children}</SelectPrimitive.Viewport>
        <SelectPrimitive.ScrollDownButton className={SCROLL_BUTTON_CLASS}>
          <ChevronDownIcon className="sk-ui-size-4" />
        </SelectPrimitive.ScrollDownButton>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
};
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = ({
  children,
  className,
  ref,
  ...props
}: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item> & {
  ref?: React.Ref<React.ElementRef<typeof SelectPrimitive.Item>>;
}) => (
  <SelectPrimitive.Item
    className={cn(
      "sk-ui-relative sk-ui-flex sk-ui-w-full sk-ui-cursor-pointer sk-ui-select-none sk-ui-items-center sk-ui-rounded-md sk-ui-py-1.5 sk-ui-pr-8 sk-ui-pl-2 sk-ui-text-sm sk-ui-outline-none sk-ui-transition-colors data-[disabled]:sk-ui-pointer-events-none data-[highlighted]:sk-ui-bg-bg-hover data-[disabled]:sk-ui-opacity-50",
      className,
    )}
    ref={ref}
    {...props}>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator className="sk-ui-absolute sk-ui-right-2 sk-ui-flex sk-ui-items-center">
      <CheckIcon className="sk-ui-size-4" />
    </SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>
);
SelectItem.displayName = SelectPrimitive.Item.displayName;

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
