"use client";

import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import type * as React from "react";

import { cn } from "../../../lib/utils";
import { useThemeStyle } from "../theme-style-context";

const DropdownMenu = DropdownMenuPrimitive.Root;

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

const DropdownMenuContent = ({
  className,
  sideOffset = 4,
  ref,
  style,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content> & {
  ref?: React.Ref<React.ElementRef<typeof DropdownMenuPrimitive.Content>>;
}) => {
  const themeStyle = useThemeStyle();

  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        className={cn(
          "swapkit-ui-preflight sk-ui-z-50 sk-ui-rounded-lg sk-ui-border sk-ui-border-border sk-ui-bg-secondary sk-ui-text-foreground sk-ui-shadow-none",
          className,
        )}
        ref={ref}
        sideOffset={sideOffset}
        style={{ ...themeStyle, ...style }}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
};
DropdownMenuContent.displayName = DropdownMenuPrimitive.Content.displayName;

const DropdownMenuCheckboxItem = ({
  className,
  ref,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem> & {
  ref?: React.Ref<React.ElementRef<typeof DropdownMenuPrimitive.CheckboxItem>>;
}) => (
  <DropdownMenuPrimitive.CheckboxItem
    className={cn(
      "sk-ui-flex sk-ui-cursor-pointer sk-ui-select-none sk-ui-items-center sk-ui-gap-2 sk-ui-rounded-md sk-ui-px-2 sk-ui-py-1.5 sk-ui-text-left sk-ui-text-sm sk-ui-outline-none sk-ui-transition-colors data-[highlighted]:sk-ui-bg-bg-hover data-[state=checked]:sk-ui-bg-bg-active",
      className,
    )}
    ref={ref}
    {...props}
  />
);
DropdownMenuCheckboxItem.displayName = DropdownMenuPrimitive.CheckboxItem.displayName;

const DropdownMenuItemIndicator = DropdownMenuPrimitive.ItemIndicator;

export { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItemIndicator, DropdownMenuTrigger };
