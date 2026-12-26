"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { ProgressBar } from "@/src/components/ui/progress";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import { STAGE_ORDER } from "@/src/components/projects/types";
import { formatDateID, formatRupiah } from "@/src/lib/format";

interface OverviewResponse {
  db: { configured: boolean; connected: boolean; message: string };
  stats: {
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalUsers: number;
    totalProducts: number;
    totalPricingTiers: number;
    openTickets: number;
    unreadTickets: number;
    newConsultations: number;
    activeProjects: number;
    unconfirmedProjects: number;
    actionRequiredProjects: number;
  };
  projectsByStage: Record<string, number>;
  recentOrders: Array<{
    id: string;
    invoiceNumber: string;
    itemTitle: string;
    customerName: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
  pendingOrdersList: Array<{
    id: string;
    invoiceNumber: string;
    itemTitle: string;
    customerName: string;
    amount: number;
    createdAt: string;
  }>;
  unconfirmedProjectsList: Array<{
    id: string;
    code: string;
    title: string;
    clientName: string;
    createdAt: string;
  }>;
  recentTickets: Array<{
    id: string;
    ticketNumber: string;
    subject: string;
    unreadForAdmin: number;
    isExpired: boolean;
    user: { name: string; email: string };
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Ringkasan admin gagal dimuat.");
        return;
      }
      setData(json);
    } catch {
      setError("Koneksi bermasalah. Ringkasan admin belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.stats;
  const totalStageProjects = STAGE_ORDER.reduce(
    (sum, st) => sum + (data?.projectsByStage?.[st.key] ?? 0),
    0
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Ringkasan"
        description="Antrean yang perlu ditindak hari ini, pendapatan, dan sebaran proyek aktif."
        action={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/produk">Produk</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/cs">Buka inbox CS</Link>
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-28 rounded-[16px]" />
            ))}
          </div>
          <Skeleton className="h-52 w-full rounded-[16px]" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {data?.db && !data.db.connected && (
            <ErrorState
              message={`Database belum terhubung: ${data.db.message}`}
              onRetry={load}
            />
          )}

          {/* 1. Antrean yang perlu dikerjakan hari ini */}
          <section className="space-y-4">
            <h2 className="text-[18px] font-semibold text-[var(--ink)]">
              Perlu ditindak
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Link
                href="/admin/transaksi"
                className="block rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-zinc-400"
              >
                <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Pembayaran menunggu
                </p>
                <p className="mt-2 text-[28px] font-semibold tabular-nums leading-none text-[var(--ink)]">
                  {s?.pendingOrders ?? 0}
                </p>
                <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
                  Periksa dan verifikasi faktur
                </p>
              </Link>

              <Link
                href="/admin/proyek"
                className="block rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-zinc-400"
              >
                <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Proyek menunggu jadwal
                </p>
                <p className="mt-2 text-[28px] font-semibold tabular-nums leading-none text-[var(--ink)]">
                  {s?.unconfirmedProjects ?? 0}
                </p>
                <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
                  Konfirmasi jadwal mulai klien
                </p>
              </Link>

              <Link
                href="/admin/cs"
                className="block rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-zinc-400"
              >
                <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Pesan CS belum dibaca
                </p>
                <p className="mt-2 text-[28px] font-semibold tabular-nums leading-none text-[var(--ink)]">
                  {s?.unreadTickets ?? 0}
                </p>
                <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
                  {s?.openTickets ?? 0} sesi sedang berlangsung
                </p>
              </Link>
            </div>
          </section>

          {/* Daftar cepat antrean pembayaran / proyek menunggu jadwal / CS */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                  Tiket CS terbaru
                </h2>
                <Link
                  href="/admin/cs"
                  className="text-[13px] font-medium text-[var(--brand)] hover:underline"
                >
                  Semua tiket
                </Link>
              </div>
              {(data?.recentTickets ?? []).length === 0 ? (
                <EmptyState
                  title="Belum ada tiket CS"
                  description="Pesan masuk dari klien akan tampil di sini."
                />
              ) : (
                <Card className="divide-y divide-[var(--border)] overflow-hidden">
                  {data?.recentTickets.map((t) => (
                    <Link
                      key={t.id}
                      href="/admin/cs"
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[var(--ink)]">
                          {t.subject}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)]">
                          {t.user.name} / {t.ticketNumber}
                        </p>
                      </div>
                      <Badge
                        variant={
                          t.unreadForAdmin > 0
                            ? "brand"
                            : t.isExpired
                            ? "secondary"
                            : "success"
                        }
                      >
                        {t.unreadForAdmin > 0
                          ? `${t.unreadForAdmin} baru`
                          : t.isExpired
                          ? "Berakhir"
                          : "Aktif"}
                      </Badge>
                    </Link>
                  ))}
                </Card>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                  Pembayaran menunggu
                </h2>
                <Link
                  href="/admin/transaksi"
                  className="text-[13px] font-medium text-[var(--brand)] hover:underline"
                >
                  Kelola
                </Link>
              </div>
              {(data?.pendingOrdersList ?? []).length === 0 ? (
                <EmptyState
                  title="Tidak ada pembayaran menunggu"
                  description="Semua faktur yang masuk sudah diproses."
                />
              ) : (
                <Card className="divide-y divide-[var(--border)] overflow-hidden">
                  {data?.pendingOrdersList.map((o) => (
                    <Link
                      key={o.id}
                      href={`/transaksi/client/${o.invoiceNumber}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[var(--ink)]">
                          {o.itemTitle}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)]">
                          {o.customerName} / {formatDateID(o.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 text-[14px] font-semibold tabular-nums text-[var(--ink)]">
                        {formatRupiah(o.amount)}
                      </span>
                    </Link>
                  ))}
                </Card>
              )}
            </section>
          </div>

          {/* 2. Pendapatan & proyek aktif per tahap (data nyata) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="space-y-4 p-6 lg:col-span-5">
              <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                Pendapatan &amp; katalog
              </h2>
              <div>
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Total pendapatan lunas
                </p>
                <p className="mt-1 text-[28px] font-semibold tabular-nums tracking-tight text-[var(--ink)]">
                  {formatRupiah(s?.totalRevenue ?? 0)}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-4 border-t border-[var(--border)] pt-4 text-[13px]">
                <div>
                  <dt className="text-[var(--ink-secondary)]">Total transaksi</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ink)]">
                    {s?.totalOrders ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-secondary)]">Akun klien</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ink)]">
                    {s?.totalUsers ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-secondary)]">Produk digital</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ink)]">
                    {s?.totalProducts ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--ink-secondary)]">Konsultasi baru</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ink)]">
                    {s?.newConsultations ?? 0}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="space-y-4 p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                  Proyek per tahap
                </h2>
                <span className="text-[12px] tabular-nums text-[var(--ink-secondary)]">
                  {totalStageProjects} total proyek
                </span>
              </div>
              <div className="space-y-3">
                {STAGE_ORDER.map((st) => {
                  const count = data?.projectsByStage?.[st.key] ?? 0;
                  const pct =
                    totalStageProjects > 0
                      ? Math.round((count / totalStageProjects) * 100)
                      : 0;
                  return (
                    <div key={st.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium text-[var(--ink)]">
                          {st.label}
                        </span>
                        <span className="tabular-nums text-[var(--ink-secondary)]">
                          {count} proyek
                        </span>
                      </div>
                      <ProgressBar value={pct} label={`Tahap ${st.label}`} />
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
