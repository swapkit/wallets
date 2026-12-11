"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "../../../lib/utils";

const inputVariants = cva(
  "sk-ui-flex sk-ui-h-10 sk-ui-w-full sk-ui-rounded-md sk-ui-border sk-ui-border-input sk-ui-bg-background sk-ui-px-3 sk-ui-py-2 sk-ui-text-sm sk-ui-ring-offset-background file:sk-ui-border-0 file:sk-ui-bg-transparent file:sk-ui-font-medium file:sk-ui-text-sm placeholder:sk-ui-text-muted-foreground disabled:sk-ui-cursor-not-allowed disabled:sk-ui-opacity-50 focus-visible:sk-ui-ring-2 focus-visible:sk-ui-ring-ring focus-visible:sk-ui-ring-offset-2 focus-visible:sk-ui-outline-none",
  {
    defaultVariants: { variant: "default" },
    variants: {
      variant: { default: "", filled: "sk-ui-bg-bg-surface sk-ui-text-foreground focus-visible:sk-ui-ring-offset-0" },
    },
  },
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, VariantProps<typeof inputVariants> {}

const Input = ({ className, type, variant, ref, ...props }: InputProps & { ref?: React.Ref<HTMLInputElement> }) => {
  return <input className={cn(inputVariants({ variant }), className)} ref={ref} type={type} {...props} />;
};
Input.displayName = "Input";

export { Input };
