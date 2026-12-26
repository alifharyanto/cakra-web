"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import { formatDateID, formatRupiah } from "@/src/lib/format";
import { MarkdownRenderer } from "@/src/components/MarkdownRenderer";

interface PurchasedOrder {
  id: string;
  invoiceNumber: string;
  itemTitle: string;
  amount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  product: {
    slug: string;
    name: string;
    sourceType: "ZIP" | "GITHUB";
    sourceUrl: string | null;
    downloadUrl: string | null;
    installTutorial: string | null;
    imageUrl: string;
  } | null;
}

export default function ClientPurchasesPage() {
  const [items, setItems] = useState<PurchasedOrder[]>([]);
  const [openTutorialId, setOpenTutorialId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/orders?status=PAID", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat daftar pembelian.");
        return;
      }
      setItems(
        (data.orders || []).filter((o: PurchasedOrder) => o.product !== null)
      );
    } catch {
      setError("Koneksi bermasalah. Daftar pembelian belum dapat dimuat.");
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
        title="Pembelian"
        description="Akses source code, panduan instalasi, dan faktur untuk produk digital yang sudah lunas."
      />

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <Skeleton key={n} className="h-36 w-full rounded-[16px]" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada pembelian"
          description="Produk digital yang sudah dibayar akan tampil di sini bersama panduan instalasinya."
          action={
            <Button asChild>
              <Link href="/produk-digital">Lihat produk digital</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((o) => {
            const p = o.product!;
            const sourceLink = p.sourceUrl || p.downloadUrl;
            const isGithub = p.sourceType === "GITHUB";
            const tutorialOpen = openTutorialId === o.id;

            return (
              <Card key={o.id} className="overflow-hidden">
                <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="h-28 w-full shrink-0 rounded-[10px] border border-[var(--border)] object-cover sm:h-24 sm:w-40"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-secondary)]">
                      <Badge variant="secondary">
                        {isGithub ? "GitHub" : "File ZIP"}
                      </Badge>
                      <span>Lunas {formatDateID(o.paidAt || o.createdAt)}</span>
                      <span className="tabular-nums">
                        {formatRupiah(o.amount)}
                      </span>
                    </div>
                    <h2 className="text-[18px] font-semibold text-[var(--ink)]">
                      {p.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {sourceLink && (
                        <Button size="sm" asChild>
                          <a
                            href={sourceLink}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {isGithub ? "Buka GitHub" : "Unduh ZIP"}
                          </a>
                        </Button>
                      )}
                      {p.installTutorial && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setOpenTutorialId(tutorialOpen ? null : o.id)
                          }
                        >
                          {tutorialOpen ? "Tutup panduan" : "Panduan instalasi"}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/transaksi/client/${o.invoiceNumber}`}>
                          Invoice
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>

                {tutorialOpen && p.installTutorial && (
                  <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] p-5 sm:p-6">
                    <p className="mb-3 text-[12px] font-medium text-[var(--ink-secondary)]">
                      Panduan instalasi ({isGithub ? "GitHub" : "ZIP"})
                    </p>
                    <MarkdownRenderer content={p.installTutorial} />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
