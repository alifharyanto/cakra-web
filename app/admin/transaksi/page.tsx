"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Button } from "@/src/components/ui/button";
import { ConfirmDialog } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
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
import { useToast } from "@/src/components/ui/toast";
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
  formatDateTimeID,
  formatRupiah,
} from "@/src/lib/format";

interface AdminOrderRow {
  id: string;
  invoiceNumber: string;
  itemTitle: string;
  itemCategory: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

const PAGE_SIZE = 10;

export default function AdminTransactionsPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingStatusChange, setPendingStatusChange] = useState<{
    order: AdminOrderRow;
    nextStatus: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminOrderRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders?scope=admin&status=${filter}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Transaksi gagal dimuat.");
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
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.itemTitle.toLowerCase().includes(q)
    );
  }, [orders, query]);

  useEffect(() => {
    setPage(1);
  }, [filter, query]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const confirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${pendingStatusChange.order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: pendingStatusChange.nextStatus }),
      });
      if (res.ok) {
        showToast("Status pembayaran diperbarui.", "success");
        setPendingStatusChange(null);
        await load();
      } else {
        showToast("Gagal memperbarui status pembayaran.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Transaksi dihapus.", "success");
        setDeleteTarget(null);
        await load();
      } else {
        showToast("Gagal menghapus transaksi.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaksi"
        description="Ubah status pembayaran dengan konfirmasi agar akses source code klien selalu terkendali."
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
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari faktur, klien, item..."
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada transaksi"
          description="Coba ubah status filter atau kata kunci pencarian."
        />
      ) : (
        <>
          <TableContainer>
            <Table className="min-w-[860px]">
              <TableHeader>
                <tr>
                  <TableHead>Faktur</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead className="w-[180px]">Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {paged.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <div className="text-[12px] font-medium tabular-nums">
                        {o.invoiceNumber}
                      </div>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        {formatDateTimeID(o.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-[var(--ink)]">
                        {o.customerName}
                      </div>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        {o.customerEmail}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-[14px] text-[var(--ink)]">
                        {o.itemTitle}
                      </div>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        {PAYMENT_METHOD_LABEL[o.paymentMethod] || o.paymentMethod}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-[var(--ink)]">
                      {formatRupiah(o.amount)}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={o.status}
                        aria-label={`Status ${o.invoiceNumber}`}
                        onChange={(e) => {
                          const nextStatus = e.target.value;
                          if (nextStatus !== o.status) {
                            setPendingStatusChange({ order: o, nextStatus });
                          }
                        }}
                        className="h-9 text-[12px]"
                      >
                        <option value="PENDING">Menunggu bayar</option>
                        <option value="PAID">Lunas</option>
                        <option value="EXPIRED">Kedaluwarsa</option>
                        <option value="CANCELLED">Dibatalkan</option>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/transaksi/client/${o.invoiceNumber}`}>
                            Faktur
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(o)}
                          aria-label={`Hapus ${o.invoiceNumber}`}
                          className="text-[var(--ink-secondary)] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Pagination
            page={page}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        onConfirm={confirmStatusChange}
        variant="default"
        title="Ubah status pembayaran?"
        description={
          pendingStatusChange
            ? `Ubah status ${pendingStatusChange.order.invoiceNumber} menjadi "${
                ORDER_STATUS_META[pendingStatusChange.nextStatus]?.label ||
                pendingStatusChange.nextStatus
              }".`
            : ""
        }
        confirmLabel="Simpan status"
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Hapus faktur ${deleteTarget?.invoiceNumber || ""}?`}
        description="Data transaksi akan dihapus permanen dari database."
        confirmLabel="Hapus transaksi"
        loading={busy}
      />
    </div>
  );
}
