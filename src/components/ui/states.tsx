import * as React from "react";
import { Button } from "./button";
import { cn } from "@/src/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-[10px] bg-[#ECECEF]", className)}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6",
        className
      )}
    >
      <p className="text-[14px] font-semibold text-[var(--ink)]">{title}</p>
      {description && (
        <p className="max-w-md text-[14px] text-[var(--ink-secondary)]">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-red-200 bg-red-50 p-5",
        className
      )}
    >
      <p className="text-[14px] text-red-800">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      )}
    </div>
  );
}

export function Pagination({
  page,
  totalItems,
  pageSize,
  onChange,
  className,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onChange: (nextPage: number) => void;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-4 text-[12px] text-[var(--ink-secondary)]",
        className
      )}
    >
      <span className="tabular-nums">
        Menampilkan {start}-{end} dari {totalItems}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Sebelumnya
        </Button>
        <span className="px-1 tabular-nums text-[var(--ink)]">
          {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Berikutnya
        </Button>
      </div>
    </div>
  );
}
