"use client";

import * as SheetPrimitive from "@radix-ui/react-dialog";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { X } from "lucide-react";
import type * as React from "react";

import { cn } from "../../../lib/utils";
import { useThemeStyle } from "../theme-style-context";

const Sheet = SheetPrimitive.Root;

const SheetTrigger = SheetPrimitive.Trigger;

const SheetClose = SheetPrimitive.Close;

const SheetPortal = SheetPrimitive.Portal;

const SheetOverlay = ({
  className,
  ref,
  style,
  ...props
}: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay> & {
  ref?: React.Ref<React.ElementRef<typeof SheetPrimitive.Overlay>>;
}) => {
  const themeStyle = useThemeStyle();

  return (
    <SheetPrimitive.Overlay
      className={cn(
        "swapkit-ui-preflight data-[state=closed]:sk-ui-fade-out-0 data-[state=open]:sk-ui-fade-in-0 sk-ui-fixed sk-ui-inset-0 sk-ui-z-50 sk-ui-bg-bg-overlay data-[state=closed]:sk-ui-animate-out data-[state=open]:sk-ui-animate-in",
        className,
      )}
      style={{ ...themeStyle, ...style }}
      {...props}
      ref={ref}
    />
  );
};
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const sheetVariants = cva(
  "swapkit-ui-preflight sk-ui-fixed sk-ui-z-50 sk-ui-gap-4 sk-ui-bg-background sk-ui-p-4 sk-ui-shadow-none sm:sk-ui-p-6 sk-ui-transition sk-ui-ease-in-out data-[state=open]:sk-ui-animate-in data-[state=closed]:sk-ui-animate-out data-[state=closed]:sk-ui-duration-300 data-[state=open]:sk-ui-duration-500 sk-ui-border-border focus:sk-ui-outline-none",
  {
    defaultVariants: { side: "right" },
    variants: {
      side: {
        bottom:
          "sk-ui-inset-x-0 sk-ui-bottom-0 sk-ui-border-t data-[state=closed]:sk-ui-slide-out-to-bottom data-[state=open]:sk-ui-slide-in-from-bottom",
        left: "sk-ui-inset-y-0 sk-ui-left-0 sk-ui-h-full sk-ui-w-full sk-ui-border-r data-[state=closed]:sk-ui-slide-out-to-left data-[state=open]:sk-ui-slide-in-from-left sm:sk-ui-max-w-sm",
        right:
          "sk-ui-inset-y-0 sk-ui-right-0 sk-ui-h-full sk-ui-w-full sk-ui-border-l data-[state=closed]:sk-ui-slide-out-to-right data-[state=open]:sk-ui-slide-in-from-right sm:sk-ui-max-w-sm",
        top: "sk-ui-inset-x-0 sk-ui-top-0 sk-ui-border-b data-[state=closed]:sk-ui-slide-out-to-top data-[state=open]:sm:sk-ui-slide-in-from-top",
      },
    },
  },
);

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  hideClose?: boolean;
}

const SheetContent = ({
  side = "right",
  className,
  children,
  hideClose,
  ref,
  style,
  ...props
}: SheetContentProps & { ref?: React.Ref<React.ElementRef<typeof SheetPrimitive.Content>> }) => {
  const themeStyle = useThemeStyle();

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        className={cn(sheetVariants({ side }), className)}
        ref={ref}
        style={{ ...themeStyle, ...style }}
        {...props}>
        {children}
        {!hideClose && (
          <SheetPrimitive.Close className="sk-ui-absolute sk-ui-top-4 sk-ui-right-4 sk-ui-rounded-sm sk-ui-opacity-70 sk-ui-ring-offset-background sk-ui-transition-opacity hover:sk-ui-opacity-100 focus:sk-ui-outline-none focus:sk-ui-ring-2 focus:sk-ui-ring-ring focus:sk-ui-ring-offset-2 disabled:sk-ui-pointer-events-none data-[state=open]:sk-ui-bg-secondary">
            <X className="sk-ui-h-4 sk-ui-w-4" />
            <span className="sk-ui-sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
};
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("sk-ui-flex sk-ui-flex-col sk-ui-space-y-2 sk-ui-text-center sm:sk-ui-text-left", className)}
    {...props}
  />
);
SheetHeader.displayName = "SheetHeader";

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "sk-ui-flex sk-ui-flex-col-reverse sm:sk-ui-flex-row sm:sk-ui-justify-end sm:sk-ui-space-x-2",
      className,
    )}
    {...props}
  />
);
SheetFooter.displayName = "SheetFooter";

const SheetTitle = ({
  className,
  ref,
  ...props
}: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title> & {
  ref?: React.Ref<React.ElementRef<typeof SheetPrimitive.Title>>;
}) => (
  <SheetPrimitive.Title
    className={cn("sk-ui-font-semibold sk-ui-text-foreground sk-ui-text-lg", className)}
    ref={ref}
    {...props}
  />
);
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = ({
  className,
  ref,
  ...props
}: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description> & {
  ref?: React.Ref<React.ElementRef<typeof SheetPrimitive.Description>>;
}) => (
  <SheetPrimitive.Description
    className={cn("sk-ui-text-muted-foreground sk-ui-text-sm", className)}
    ref={ref}
    {...props}
  />
);
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};
