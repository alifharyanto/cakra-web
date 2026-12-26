"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { ConfirmDialog, Dialog } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import { Textarea } from "@/src/components/ui/textarea";
import { useToast } from "@/src/components/ui/toast";
import {
  ORDER_STATUS_META,
  formatDateTimeID,
  formatRupiah,
} from "@/src/lib/format";

interface TagihanRow {
  id: string;
  code: string;
  invoiceNumber: string;
  recipientName: string | null;
  details: string;
  amount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  user: {
    id: string;
    clientCode: string | null;
    name: string;
    email: string;
  } | null;
}

interface UserOption {
  id: string;
  clientCode: string | null;
  name: string;
  email: string;
}

function statusVariant(status: string) {
  if (status === "PAID") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  return "destructive" as const;
}

export default function AdminTagihanPage() {
  const { showToast } = useToast();
  const [invoices, setInvoices] = useState<TagihanRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [userId, setUserId] = useState("");
  const [details, setDetails] = useState("");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TagihanRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, usrRes] = await Promise.all([
        fetch("/api/admin/tagihan", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
      ]);
      if (!invRes.ok) {
        setError("Gagal memuat daftar tagihan.");
        return;
      }
      const [invData, usrData] = await Promise.all([
        invRes.json(),
        usrRes.ok ? usrRes.json() : Promise.resolve({ users: [] }),
      ]);
      setInvoices(invData.invoices || []);
      setUsers(usrData.users || []);
    } catch {
      setError("Koneksi bermasalah. Tagihan belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCopy = async (inv: TagihanRow) => {
    const url = `${window.location.origin}/tagihan/${inv.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(inv.id);
      showToast("Link tagihan disalin.", "success");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast(url, "info");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/tagihan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          userId,
          details: details.trim(),
          amount: Number(amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal membuat tagihan.");
        return;
      }
      setModalOpen(false);
      setRecipientName("");
      setUserId("");
      setDetails("");
      setAmount("");
      showToast("Tagihan dibuat.", "success");
      await load();
    } catch {
      setFormError("Koneksi bermasalah.");
    } finally {
      setCreating(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/tagihan/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Tagihan dihapus.", "success");
        setDeleteTarget(null);
        await load();
      } else {
        showToast("Gagal menghapus tagihan.", "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tagihan"
        description="Buat tautan pembayaran untuk klien dan bagikan URL tagihannya."
        action={
          <Button
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Buat tagihan</span>
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : invoices.length === 0 ? (
        <EmptyState
          title="Belum ada tagihan"
          description="Buat tagihan baru untuk mendapatkan tautan pembayaran QRIS yang bisa langsung dikirim ke klien."
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[820px]">
            <TableHeader>
              <tr>
                <TableHead>Faktur</TableHead>
                <TableHead>Ditagihkan ke</TableHead>
                <TableHead>Detail</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => {
                const meta =
                  ORDER_STATUS_META[inv.status] ?? ORDER_STATUS_META.PENDING;
                const displayRecipient =
                  inv.recipientName || inv.user?.name || "-";
                return (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <div className="text-[12px] font-medium tabular-nums">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        /tagihan/{inv.code}
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px]">
                      <div className="font-medium text-[var(--ink)]">
                        {displayRecipient}
                      </div>
                      {inv.user && (
                        <div className="text-[12px] text-[var(--ink-secondary)]">
                          {inv.user.email}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <p className="truncate text-[13px] text-[var(--ink)]">
                        {inv.details}
                      </p>
                      <p className="text-[12px] text-[var(--ink-secondary)]">
                        {formatDateTimeID(inv.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatRupiah(inv.amount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(inv.status)}>
                        {meta.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopy(inv)}
                        >
                          {copiedId === inv.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Salin link</span>
                            </>
                          )}
                        </Button>
                        <Button variant="outline" size="icon-sm" asChild>
                          <Link
                            href={`/tagihan/${inv.code}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Buka tagihan"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(inv)}
                          aria-label={`Hapus ${inv.invoiceNumber}`}
                          className="text-[var(--ink-secondary)] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Dialog buat tagihan */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat tagihan baru"
        className="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
              {formError}
            </p>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="tgh-name"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Nama lengkap (opsional)
            </label>
            <Input
              id="tgh-name"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="tgh-user"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Akun yang ditagih (opsional)
            </label>
            <Select
              id="tgh-user"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              <option value="">Tidak dihubungkan ke akun</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.clientCode || u.email})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="tgh-details"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Detail tagihan
            </label>
            <Textarea
              id="tgh-details"
              required
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Contoh: Pelunasan pembuatan website company profile dan domain 1 tahun."
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="tgh-amount"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Nominal (Rp)
            </label>
            <Input
              id="tgh-amount"
              type="number"
              min={1000}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="200000"
            />
            {Number(amount) > 0 && (
              <p className="text-[13px] font-medium tabular-nums text-[var(--ink-secondary)]">
                Rp{new Intl.NumberFormat("id-ID").format(Number(amount))}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={creating}>
              Generate tagihan
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Hapus tagihan ${deleteTarget?.invoiceNumber || ""}?`}
        description="Tautan tagihan ini tidak akan bisa dibuka lagi."
        confirmLabel="Hapus"
        loading={deleting}
      />
    </div>
  );
}
