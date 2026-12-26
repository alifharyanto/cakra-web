"use client";

import * as React from "react";
import { cn } from "@/src/lib/utils";

export interface FilterTabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface FilterTabsProps<T extends string = string> {
  options: FilterTabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}

export function FilterTabs<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: FilterTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]",
              active
                ? "bg-[var(--ink)] text-white"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
            )}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="tabular-nums opacity-75">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
