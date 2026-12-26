import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/src/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[12px] font-medium leading-4 whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[var(--ink)] text-white",
        brand: "bg-[var(--brand-soft)] text-[var(--brand)]",
        secondary: "bg-[var(--bg)] text-[var(--ink-secondary)]",
        outline: "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]",
        success: "bg-emerald-50 text-emerald-800",
        warning: "bg-amber-50 text-amber-800",
        destructive: "bg-red-50 text-red-700",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
