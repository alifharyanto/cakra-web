import * as React from "react";
import { cn } from "@/src/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-secondary)]/70 transition-colors hover:border-zinc-300 focus-visible:border-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]/20 disabled:cursor-not-allowed disabled:bg-[var(--bg)] disabled:opacity-60 aria-[invalid=true]:border-red-500",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export { Input };
