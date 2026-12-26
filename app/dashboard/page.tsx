"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { ProgressBar } from "@/src/components/ui/progress";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import {
  stageLabelOf,
  type ProjectDetailData,
} from "@/src/components/projects/types";
import {
  ORDER_STATUS_META,
  formatDateID,
  formatRupiah,
} from "@/src/lib/format";

interface SummaryOrder {
  id: string;
  invoiceNumber: string;
  itemTitle: string;
  amount: number;
  status: string;
  createdAt: string;
}

function orderBadgeVariant(status: string) {
  if (status === "PAID") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  return "destructive" as const;
}

export default function ClientDashboardPage() {
  const [userName, setUserName] = useState("");
  const [projects, setProjects] = useState<ProjectDetailData[]>([]);
  const [orders, setOrders] = useState<SummaryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, projRes, ordRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
      ]);
      if (!meRes.ok || !projRes.ok || !ordRes.ok) {
        setError("Sebagian data ringkasan gagal dimuat.");
        return;
      }
      const [meData, projData, ordData] = await Promise.all([
        meRes.json(),
        projRes.json(),
        ordRes.json(),
      ]);
      setUserName(meData.user?.name || "Klien");
      setProjects(projData.projects || []);
      setOrders(ordData.orders || []);
    } catch {
      setError("Koneksi bermasalah. Ringkasan belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const primaryProject =
    projects.find((p) => p.actionRequired && p.actionTitle?.trim()) ||
    projects[0] ||
    null;

  return (
    <div className="space-y-8">
      <PageHeader
        title={userName ? `Halo, ${userName}` : "Ringkasan"}
        description="Lihat proyek aktif, tindakan yang ditunggu, dan transaksi terbaru Anda."
        action={
          <Button asChild>
            <Link href="/dashboard/cs">Chat CS</Link>
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-44 w-full rounded-[16px]" />
          <Skeleton className="h-52 w-full rounded-[16px]" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {/* Blok utama: proyek aktif */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                Proyek aktif
              </h2>
              {projects.length > 0 && (
                <Link
                  href="/dashboard/proyek"
                  className="text-[13px] font-medium text-[var(--brand)] hover:underline"
                >
                  Semua proyek
                </Link>
              )}
            </div>

            {!primaryProject ? (
              <EmptyState
                title="Belum ada proyek website"
                description="Setelah Anda memesan paket pembuatan website, progresnya akan tampil di sini."
                action={
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/#harga">Lihat paket website</Link>
                  </Button>
                }
              />
            ) : (
              <Card className="space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[18px] font-semibold text-[var(--ink)]">
                      {primaryProject.websiteName || primaryProject.title}
                    </h3>
                    <p className="text-[14px] text-[var(--ink-secondary)]">
                      {primaryProject.summarySentenceResolved}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        !primaryProject.scheduleConfirmed
                          ? "warning"
                          : primaryProject.status === "LIVE"
                          ? "success"
                          : "brand"
                      }
                    >
                      {!primaryProject.scheduleConfirmed
                        ? "Menunggu jadwal"
                        : stageLabelOf(primaryProject.status)}
                    </Badge>
                    <span className="text-[14px] font-semibold tabular-nums text-[var(--ink)]">
                      {primaryProject.progress}%
                    </span>
                  </div>
                </div>

                <ProgressBar
                  value={primaryProject.progress}
                  label="Progres proyek aktif"
                />

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-4 text-[13px]">
                  <span className="text-[var(--ink-secondary)]">
                    Target selesai:{" "}
                    <span className="font-medium text-[var(--ink)]">
                      {primaryProject.dueDate
                        ? formatDateID(primaryProject.dueDate)
                        : "Belum dikonfirmasi"}
                    </span>
                  </span>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/dashboard/proyek/${primaryProject.publicId}`}>
                      Buka detail proyek
                    </Link>
                  </Button>
                </div>
              </Card>
            )}
          </section>

          {/* Tindakan yang ditunggu (hanya tampil bila ada) */}
          {projects.some((p) => p.actionRequired && p.actionTitle?.trim()) && (
            <section className="space-y-4">
              <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                Menunggu tindakan Anda
              </h2>
              <div className="divide-y divide-[var(--brand-soft-border)] rounded-[16px] border border-[var(--brand-soft-border)] bg-[var(--brand-soft)]">
                {projects
                  .filter((p) => p.actionRequired && p.actionTitle?.trim())
                  .map((p) => (
                    <div
                      key={p.publicId}
                      className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <p className="text-[12px] font-medium text-[var(--brand)]">
                          {p.websiteName || p.title}
                        </p>
                        <p className="text-[14px] font-semibold text-[var(--ink)]">
                          {p.actionTitle}
                        </p>
                      </div>
                      <Button size="sm" asChild>
                        <Link href={p.actionCtaUrl || "/dashboard/cs"}>
                          {p.actionCtaLabel?.trim() || "Tindak lanjuti"}
                        </Link>
                      </Button>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* Transaksi terbaru */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                Transaksi terbaru
              </h2>
              {orders.length > 0 && (
                <Link
                  href="/dashboard/transaksi"
                  className="text-[13px] font-medium text-[var(--brand)] hover:underline"
                >
                  Semua transaksi
                </Link>
              )}
            </div>

            {orders.length === 0 ? (
              <EmptyState
                title="Belum ada transaksi"
                description="Riwayat pembelian produk digital dan jasa website akan muncul di sini."
              />
            ) : (
              <Card className="divide-y divide-[var(--border)] overflow-hidden">
                {orders.slice(0, 5).map((o) => {
                  const meta =
                    ORDER_STATUS_META[o.status] ?? ORDER_STATUS_META.PENDING;
                  return (
                    <Link
                      key={o.id}
                      href={`/transaksi/client/${o.invoiceNumber}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-[14px] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--ink)]">
                          {o.itemTitle}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)]">
                          {o.invoiceNumber} / {formatDateID(o.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold tabular-nums text-[var(--ink)]">
                          {formatRupiah(o.amount)}
                        </span>
                        <Badge variant={orderBadgeVariant(o.status)}>
                          {meta.label}
                        </Badge>
                      </div>
                    </Link>
                  );
                })}
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}
