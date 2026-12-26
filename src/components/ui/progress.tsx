import * as React from "react";
import { cn } from "@/src/lib/utils";

interface ProgressBarProps {
  value: number;
  label?: string;
  className?: string;
}

export function ProgressBar({ value, label = "Progres", className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-[6px] bg-[var(--bg)]",
        className
      )}
    >
      <div
        className="h-full rounded-[6px] bg-[var(--ink)] transition-[width] duration-200"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
