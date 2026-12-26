"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Card } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import {
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
} from "@/src/components/ui/states";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import { FilterTabs } from "@/src/components/ui/tabs";
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
  formatDateID,
  formatRupiah,
} from "@/src/lib/format";

interface ClientOrder {
  id: string;
  invoiceNumber: string;
  itemTitle: string;
  itemCategory: string;
  amount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

const PAGE_SIZE = 10;

function orderBadgeVariant(status: string) {
  if (status === "PAID") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  return "destructive" as const;
}

export default function ClientTransactionsPage() {
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders?status=${filter}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat riwayat transaksi.");
        return;
      }
      setOrders(data.orders || []);
    } catch {
      setError("Koneksi bermasalah. Transaksi belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.invoiceNumber.toLowerCase().includes(q) ||
        o.itemTitle.toLowerCase().includes(q)
    );
  }, [orders, query]);

  useEffect(() => {
    setPage(1);
  }, [filter, query]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Transaksi"
        description="Riwayat pembayaran dan faktur yang siap dicetak."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={filter}
          onChange={setFilter}
          options={[
            { id: "ALL", label: "Semua" },
            { id: "PENDING", label: "Menunggu" },
            { id: "PAID", label: "Lunas" },
            { id: "CANCELLED", label: "Batal" },
          ]}
        />
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nomor faktur..."
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <Card className="space-y-3 p-5">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada transaksi"
          description="Coba ubah status filter atau kata kunci pencarian nomor faktur."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block">
            <TableContainer>
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Faktur</TableHead>
                    <TableHead>Produk atau jasa</TableHead>
                    <TableHead>Metode</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead className="text-right">Nominal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {paged.map((order) => {
                    const meta =
                      ORDER_STATUS_META[order.status] ??
                      ORDER_STATUS_META.PENDING;
                    return (
                      <TableRow key={order.id}>
                        <TableCell className="text-[12px] font-medium tabular-nums">
                          {order.invoiceNumber}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-[var(--ink)]">
                            {order.itemTitle}
                          </p>
                          <p className="text-[12px] text-[var(--ink-secondary)]">
                            {order.itemCategory}
                          </p>
                        </TableCell>
                        <TableCell className="text-[13px] text-[var(--ink-secondary)]">
                          {PAYMENT_METHOD_LABEL[order.paymentMethod] ||
                            order.paymentMethod}
                        </TableCell>
                        <TableCell className="text-[13px] tabular-nums text-[var(--ink-secondary)]">
                          {formatDateID(order.createdAt)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-[var(--ink)]">
                          {formatRupiah(order.amount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={orderBadgeVariant(order.status)}>
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/transaksi/client/${order.invoiceNumber}`}
                            className="text-[13px] font-medium text-[var(--brand)] hover:underline"
                          >
                            Lihat faktur
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          {/* Mobile list */}
          <Card className="divide-y divide-[var(--border)] overflow-hidden md:hidden">
            {paged.map((order) => {
              const meta =
                ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDING;
              return (
                <div key={order.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-[var(--ink)]">
                        {order.itemTitle}
                      </p>
                      <p className="text-[12px] text-[var(--ink-secondary)]">
                        {order.invoiceNumber} / {formatDateID(order.createdAt)}
                      </p>
                    </div>
                    <Badge variant={orderBadgeVariant(order.status)}>
                      {meta.label}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-[var(--ink-secondary)]">
                      {PAYMENT_METHOD_LABEL[order.paymentMethod] ||
                        order.paymentMethod}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">
                      {formatRupiah(order.amount)}
                    </span>
                  </div>
                  <Link
                    href={`/transaksi/client/${order.invoiceNumber}`}
                    className="inline-block text-[12px] font-medium text-[var(--brand)] underline underline-offset-4"
                  >
                    Lihat faktur
                  </Link>
                </div>
              );
            })}
          </Card>

          <Pagination
            page={page}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}
