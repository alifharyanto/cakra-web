import * as React from "react";
import { cn } from "@/src/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  action,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-4",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
          {title}
        </h1>
        {description && (
          <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)]">
            {description}
          </p>
        )}
      </div>
      {action && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {action}
        </div>
      )}
    </header>
  );
}
