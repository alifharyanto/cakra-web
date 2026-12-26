"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, KeyRound, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Dialog } from "@/src/components/ui/dialog";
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
import { useToast } from "@/src/components/ui/toast";
import { formatDateTimeID } from "@/src/lib/format";

interface AdminUserRow {
  id: string;
  clientCode: string | null;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  phone: string | null;
  adminTag: string | null;
  authProvider: "LOCAL" | "GOOGLE" | "BOTH";
  lastLoginAt: string | null;
  lastIpAddress: string | null;
  createdAt: string;
  _count: { orders: number; projects: number };
}

const PAGE_SIZE = 10;

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [adminTag, setAdminTag] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Akun klien gagal dimuat.");
        return;
      }
      setUsers(data.users || []);
    } catch {
      setError("Koneksi bermasalah. Akun klien belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (providerFilter !== "ALL" && u.authProvider !== providerFilter)
        return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.clientCode || "").toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q)
      );
    });
  }, [users, query, providerFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, providerFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, phone, adminTag, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal membuat akun.");
        return;
      }
      setModalOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setPhone("");
      setAdminTag("");
      showToast("Akun baru dibuat.", "success");
      await load();
    } finally {
      setCreating(false);
    }
  };

  const changeRole = async (id: string, nextRole: "USER" | "ADMIN") => {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      showToast("Peran akun diperbarui.", "success");
      await load();
    } else {
      showToast("Gagal memperbarui peran.", "error");
    }
  };

  const confirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-otp": otpCode.trim(),
        },
        body: JSON.stringify({ otpCode: otpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || "Kode OTP A2F tidak valid.");
        return;
      }
      setDeleteTarget(null);
      setOtpCode("");
      showToast("Akun dihapus.", "success");
      await load();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Akun klien"
        description="Riwayat daftar, login terakhir, IP, metode login, dan hapus akun dengan A2F OTP."
        action={
          <Button
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Tambah akun</span>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, email, ID..."
            className="pl-9"
          />
        </div>
        <Select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          aria-label="Filter metode login"
          className="w-full sm:w-52"
        >
          <option value="ALL">Semua metode</option>
          <option value="LOCAL">Lokal</option>
          <option value="GOOGLE">Google</option>
          <option value="BOTH">Lokal &amp; Google</option>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-14 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada akun"
          description="Ubah filter atau kata kunci pencarian."
        />
      ) : (
        <>
          <TableContainer>
            <Table className="min-w-[920px]">
              <TableHeader>
                <tr>
                  <TableHead>Klien &amp; ID</TableHead>
                  <TableHead>Kontak</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead>Aktivitas &amp; IP</TableHead>
                  <TableHead className="w-[140px]">Peran</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {paged.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        {u.clientCode || "-"}
                      </div>
                      <div className="font-medium text-[var(--ink)]">
                        {u.name}
                      </div>
                      {u.adminTag && (
                        <Badge variant="default" className="mt-1">
                          {u.adminTag}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-[12px]">
                      <div className="font-medium text-[var(--ink)]">
                        {u.email}
                      </div>
                      <div className="text-[var(--ink-secondary)]">
                        {u.phone || "Belum isi WA"}
                      </div>
                      <div className="text-[var(--ink-secondary)] tabular-nums">
                        {u._count.orders} order / {u._count.projects} proyek
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          u.authProvider === "GOOGLE"
                            ? "brand"
                            : u.authProvider === "BOTH"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {u.authProvider === "BOTH"
                          ? "Lokal & Google"
                          : u.authProvider === "GOOGLE"
                          ? "Google"
                          : "Lokal"}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-y-0.5 text-[12px] text-[var(--ink-secondary)]">
                      <div>
                        Daftar:{" "}
                        <span className="tabular-nums text-[var(--ink)]">
                          {formatDateTimeID(u.createdAt)}
                        </span>
                      </div>
                      <div>
                        Login:{" "}
                        <span className="tabular-nums text-[var(--ink)]">
                          {u.lastLoginAt
                            ? formatDateTimeID(u.lastLoginAt)
                            : "Belum pernah"}
                        </span>
                      </div>
                      <div className="tabular-nums">
                        IP: {u.lastIpAddress || "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={u.role}
                        aria-label={`Peran ${u.name}`}
                        onChange={(e) =>
                          changeRole(u.id, e.target.value as "USER" | "ADMIN")
                        }
                        className="h-9 text-[12px]"
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDeleteTarget(u);
                          setOtpCode("");
                          setDeleteError(null);
                        }}
                        className="text-red-700 hover:border-red-200 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </Button>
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

      {/* A2F OTP Delete Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Hapus akun ${deleteTarget?.name || ""}?`}
        description="Akun, sesi, proyek, dan riwayat chat akan dihapus permanen. Masukkan ADMIN_DELETE_OTP dari .env."
        className="max-w-md"
      >
        <form onSubmit={confirmDelete} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-[10px] border border-red-200 bg-red-50 p-3 text-[12px] text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Akun: {deleteTarget?.email}</span>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="otp-delete"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Kode verifikasi A2F / OTP Admin
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
              <Input
                id="otp-delete"
                required
                type="password"
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Masukkan OTP Admin"
                className="pl-9 font-mono tracking-widest"
              />
            </div>
          </div>
          {deleteError && (
            <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="destructive" loading={deleting}>
              Verifikasi &amp; hapus
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Tambah akun */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah akun"
        className="max-w-md"
      >
        <form onSubmit={createAccount} className="space-y-3">
          {formError && (
            <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {formError}
            </p>
          )}
          <Input
            required
            placeholder="Nama lengkap"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            required
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            required
            type="tel"
            placeholder="Nomor WhatsApp"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            required
            type="password"
            minLength={8}
            placeholder="Password (min. 8 karakter)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            placeholder="Tag privat admin (opsional)"
            value={adminTag}
            onChange={(e) => setAdminTag(e.target.value)}
          />
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
          >
            <option value="USER">Klien (USER)</option>
            <option value="ADMIN">Administrator (ADMIN)</option>
          </Select>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={creating}>
              Buat akun
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
