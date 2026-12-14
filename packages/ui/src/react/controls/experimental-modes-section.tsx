"use client";

import type { Control } from "react-hook-form";
import { cn } from "../../lib/utils";
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "../components/ui/form";
import { DevBadge } from "../components/ui/wallet-selection-field";
import { WIDGET_MODE_LABELS } from "../lib/widget-modes";
import type { ControlsStoreFieldValues, WidgetMode } from "../types";

const EXPERIMENTAL_MODE_TOGGLES = [
  { description: "Adds a Limit tab next to Swap (coming soon)", label: "Limit orders", mode: "limit" },
  {
    description: "Send, receive and per-chain views in the wallet drawer",
    label: WIDGET_MODE_LABELS.wallet,
    mode: "wallet",
  },
] as const satisfies ReadonlyArray<{ mode: WidgetMode; label: string; description: string }>;

export function ExperimentalModesSection({ control }: { control: Control<ControlsStoreFieldValues> }) {
  return (
    <section className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3">
      <h3 className="sk-ui-text-xs sk-ui-font-medium sk-ui-uppercase sk-ui-tracking-wider sk-ui-text-muted-foreground">
        Modes
      </h3>

      {EXPERIMENTAL_MODE_TOGGLES.map(({ mode, label, description }) => (
        <FormField
          control={control}
          key={mode}
          name="modes"
          render={({ field }) => {
            const isOn = field.value.includes(mode);
            return (
              <FormItem className="sk-ui-gap-1">
                <div className="sk-ui-flex sk-ui-flex-row sk-ui-items-center sk-ui-justify-between sk-ui-gap-4">
                  <FormLabel className="sk-ui-text-sm sk-ui-font-medium">
                    <span className="sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5">
                      {label}
                      <DevBadge />
                    </span>
                  </FormLabel>

                  <FormControl>
                    <button
                      aria-checked={isOn}
                      className={cn(
                        "sk-ui-relative sk-ui-inline-flex sk-ui-h-6 sk-ui-w-11 sk-ui-shrink-0 sk-ui-cursor-pointer sk-ui-rounded-full sk-ui-border-2 sk-ui-border-transparent sk-ui-transition-colors",
                        "focus-visible:sk-ui-outline-none focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring focus-visible:sk-ui-ring-offset-2",
                        isOn ? "sk-ui-bg-accent" : "sk-ui-bg-white/10",
                      )}
                      onClick={() => {
                        const without = field.value.filter((value) => value !== mode);
                        field.onChange(isOn ? without : [...without, mode]);
                      }}
                      role="switch"
                      type="button">
                      <span
                        className={cn(
                          "sk-ui-pointer-events-none sk-ui-block sk-ui-h-5 sk-ui-w-5 sk-ui-rounded-full sk-ui-bg-background sk-ui-ring-0 sk-ui-transition-transform",
                          isOn ? "sk-ui-translate-x-5" : "sk-ui-translate-x-0",
                        )}
                      />
                    </button>
                  </FormControl>
                </div>

                <FormDescription className="sk-ui-text-xs">{description}</FormDescription>
              </FormItem>
            );
          }}
        />
      ))}
    </section>
  );
}
