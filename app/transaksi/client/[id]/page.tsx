"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { BrandMark } from "@/src/components/BrandMark";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Skeleton } from "@/src/components/ui/states";
import {
  ORDER_STATUS_META,
  formatDateTimeID,
  formatRupiah,
} from "@/src/lib/format";
import type { PublicBusinessProfile } from "@/src/lib/business";

interface AddonSnapshot {
  id: string;
  name: string;
  priceNumber: number;
}

interface TransactionDetail {
  id: string;
  invoiceNumber: string;
  itemTitle: string;
  itemCategory: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  baseAmount: number;
  addonsAmount: number;
  amount: number;
  selectedAddons: AddonSnapshot[] | null;
  paymentMethod: string;
  status: string;
  midtransOrderId: string | null;
  paidAt: string | null;
  createdAt: string;
  project?: { id: string; publicId?: string | null; code: string } | null;
}

function statusVariant(status: string) {
  if (status === "PAID") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  return "destructive" as const;
}

function TransactionDetailContent() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<TransactionDetail | null>(null);
  const [biz, setBiz] = useState<PublicBusinessProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/orders/${params.id}`, { cache: "no-store" }),
      fetch("/api/business", { cache: "no-store" }),
    ])
      .then(async ([oRes, bRes]) => {
        const oData = await oRes.json();
        if (!oRes.ok) {
          setError(oData.error || "Faktur tidak ditemukan.");
        } else {
          setOrder(oData.order);
        }
        const bData = await bRes.json();
        if (bData.business) setBiz(bData.business);
      })
      .catch(() => setError("Gagal memuat faktur."))
      .finally(() => setLoading(false));
  }, [params.id]);

  const statusMeta = order
    ? ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDING
    : null;
  const addons = Array.isArray(order?.selectedAddons)
    ? order.selectedAddons
    : [];

  return (
    <div className="min-h-dvh bg-[var(--bg)] px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/dashboard/transaksi"
            className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke transaksi</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {order?.project && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={
                    order.project.publicId
                      ? `/dashboard/proyek/${order.project.publicId}`
                      : "/dashboard/proyek"
                  }
                >
                  Lihat proyek
                </Link>
              </Button>
            )}
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>Cetak PDF</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <Card className="space-y-4 p-8">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </Card>
        ) : error || !order ? (
          <Card className="space-y-3 p-8">
            <h1 className="font-heading text-[22px] font-semibold text-[var(--ink)]">
              Faktur tidak dapat dibuka
            </h1>
            <p className="text-[14px] text-[var(--ink-secondary)]">{error}</p>
            <Button size="sm" asChild>
              <Link href="/auth/login">Masuk</Link>
            </Button>
          </Card>
        ) : (
          <article className="space-y-6 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 print:rounded-none print:border-0 print:p-0">
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[var(--border)] pb-6">
              <div className="space-y-2">
                <BrandMark
                  logoUrl={biz?.logoUrl}
                  businessName={biz?.businessName || "CakraWeb"}
                  variant="invoice"
                />
                <div className="space-y-0.5 text-[12px] text-[var(--ink-secondary)]">
                  <p className="font-semibold text-[var(--ink)]">
                    {biz?.legalName || biz?.businessName || "CakraWeb"}
                  </p>
                  {biz?.address && <p>{biz.address}</p>}
                  <p>
                    {biz?.email || "halo@cakraweb.id"}
                    {biz?.phone ? ` / ${biz.phone}` : ""}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-left sm:text-right">
                <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Faktur resmi
                </p>
                <p className="font-heading text-[20px] font-semibold tabular-nums text-[var(--ink)]">
                  {order.invoiceNumber}
                </p>
                {statusMeta && (
                  <Badge variant={statusVariant(order.status)}>
                    {statusMeta.label}
                  </Badge>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 border-b border-[var(--border)] pb-6 text-[13px] sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Ditagihkan kepada
                </p>
                <p className="font-semibold text-[var(--ink)]">
                  {order.customerName}
                </p>
                <p className="text-[var(--ink-secondary)]">
                  {order.customerEmail}
                </p>
                {order.customerPhone && (
                  <p className="text-[var(--ink-secondary)]">
                    {order.customerPhone}
                  </p>
                )}
              </div>
              <div className="space-y-1 sm:text-right">
                <p className="text-[var(--ink-secondary)]">
                  Tanggal terbit:{" "}
                  <span className="font-medium tabular-nums text-[var(--ink)]">
                    {formatDateTimeID(order.createdAt)}
                  </span>
                </p>
                <p className="text-[var(--ink-secondary)]">
                  Metode:{" "}
                  <span className="font-medium text-[var(--ink)]">
                    QRIS (Midtrans)
                  </span>
                </p>
                {order.midtransOrderId && (
                  <p className="text-[var(--ink-secondary)]">
                    Referensi:{" "}
                    <span className="font-medium tabular-nums text-[var(--ink)]">
                      {order.midtransOrderId}
                    </span>
                  </p>
                )}
                {order.paidAt && (
                  <p className="text-[var(--ink-secondary)]">
                    Dibayar:{" "}
                    <span className="font-medium tabular-nums text-emerald-800">
                      {formatDateTimeID(order.paidAt)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--border)] text-[12px] font-medium text-[var(--ink-secondary)]">
                  <th className="py-3">Item</th>
                  <th className="py-3">Kategori</th>
                  <th className="py-3 text-right">Harga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="py-3 font-medium text-[var(--ink)]">
                    {order.itemTitle}
                  </td>
                  <td className="py-3 text-[12px] text-[var(--ink-secondary)]">
                    {order.itemCategory}
                  </td>
                  <td className="py-3 text-right font-medium tabular-nums text-[var(--ink)]">
                    {formatRupiah(order.baseAmount || order.amount)}
                  </td>
                </tr>
                {addons.map((addon) => (
                  <tr key={addon.id}>
                    <td className="py-3 text-[13px] text-[var(--ink)]">
                      Tambahan: {addon.name}
                    </td>
                    <td className="py-3 text-[12px] text-[var(--ink-secondary)]">
                      Add-on
                    </td>
                    <td className="py-3 text-right text-[13px] font-medium tabular-nums text-[var(--ink)]">
                      {formatRupiah(addon.priceNumber)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end border-t border-[var(--border)] pt-4">
              <div className="w-full max-w-xs space-y-2 text-[14px]">
                <div className="flex justify-between text-[var(--ink-secondary)]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatRupiah(order.amount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border)] pt-2 text-[18px] font-semibold text-[var(--ink)]">
                  <span>Total</span>
                  <span className="tabular-nums text-[var(--brand)]">
                    {formatRupiah(order.amount)}
                  </span>
                </div>
              </div>
            </div>

            <p className="border-t border-[var(--border)] pt-4 text-center text-[12px] text-[var(--ink-secondary)]">
              Faktur ini diterbitkan secara elektronik oleh{" "}
              {biz?.legalName || biz?.businessName || "CakraWeb"} dan sah tanpa
              tanda tangan basah.
            </p>
          </article>
        )}
      </div>
    </div>
  );
}

export default function TransactionClientPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[14px] text-[var(--ink-secondary)]">
          Memuat faktur...
        </div>
      }
    >
      <TransactionDetailContent />
    </Suspense>
  );
}
