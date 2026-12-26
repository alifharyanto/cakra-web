"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { ProgressBar } from "@/src/components/ui/progress";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import {
  stageLabelOf,
  type ProjectDetailData,
} from "@/src/components/projects/types";
import { formatDateID } from "@/src/lib/format";

export default function ClientProjectsListPage() {
  const [projects, setProjects] = useState<ProjectDetailData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat daftar proyek.");
        return;
      }
      setProjects(data.projects || []);
    } catch {
      setError("Koneksi bermasalah. Daftar proyek belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Proyek saya"
        description="Pilih proyek untuk melihat tahap pengerjaan, tugas, dan riwayat update."
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="space-y-4 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="Belum ada proyek"
          description="Anda belum memiliki proyek website yang berjalan atau selesai."
          action={
            <Button asChild>
              <Link href="/#harga">Lihat paket website</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const title = p.websiteName || p.title;
            const latestText =
              p.latestUpdate?.body?.trim() || "Belum ada update terbaru.";
            return (
              <Link
                key={p.publicId}
                href={`/dashboard/proyek/${p.publicId}`}
                className="group block rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6 transition-colors hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-[18px] font-semibold text-[var(--ink)] group-hover:text-[var(--brand)]">
                      {title}
                    </h2>
                    <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                      Paket {p.packageName}
                    </p>
                  </div>
                  {p.actionRequired && p.actionTitle && (
                    <Badge variant="brand">Perlu tindakan</Badge>
                  )}
                </div>

                <div className="mt-5 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[var(--ink)]">
                      {p.completedAt
                        ? "Selesai"
                        : !p.scheduleConfirmed
                        ? "Menunggu jadwal"
                        : p.currentStepLabel || stageLabelOf(p.status)}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">
                      {p.progress}%
                    </span>
                  </div>
                  <ProgressBar value={p.progress} label={`Progres ${title}`} />
                </div>

                <div className="mt-5 space-y-1 border-t border-[var(--border)] pt-4 text-[12px] text-[var(--ink-secondary)]">
                  <p>
                    Target selesai:{" "}
                    <span className="text-[var(--ink)]">
                      {p.dueDate
                        ? formatDateID(p.dueDate)
                        : "Belum dikonfirmasi"}
                    </span>
                  </p>
                  <p className="truncate">Update: {latestText}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
