import * as React from "react";
import { cn } from "@/src/lib/utils";

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  enabled?: boolean;
  className?: string;
}

export function Tooltip({
  label,
  children,
  enabled = true,
  className,
}: TooltipProps) {
  if (!enabled) return <>{children}</>;
  return (
    <span className={cn("group/tip relative inline-flex w-full", className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute top-1/2 left-full z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-[var(--ink)] px-2.5 py-1.5 text-[12px] font-medium text-white opacity-0 transition-opacity duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}
