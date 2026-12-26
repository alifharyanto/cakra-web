"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { ConfirmDialog, Dialog } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { ProgressBar } from "@/src/components/ui/progress";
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
  STAGE_ORDER,
  stageLabelOf,
  type ProjectDetailData,
} from "@/src/components/projects/types";
import { formatDateID } from "@/src/lib/format";

interface ProjectListRow extends ProjectDetailData {
  totalTasks?: number;
  completedTasks?: number;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
  clientCode?: string | null;
}

const PAGE_SIZE = 10;

export default function AdminProjectsListPage() {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<ProjectListRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"updated" | "progress" | "due" | "name">(
    "updated"
  );
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [userId, setUserId] = useState("");
  const [websiteName, setWebsiteName] = useState("");
  const [packageName, setPackageName] = useState("Business");
  const [domain, setDomain] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [scheduleConfirmed, setScheduleConfirmed] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProjectListRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, uRes] = await Promise.all([
        fetch("/api/projects?scope=admin", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
      ]);
      if (!pRes.ok) {
        setError("Gagal memuat daftar proyek.");
        return;
      }
      const [pData, uData] = await Promise.all([pRes.json(), uRes.json()]);
      setProjects(pData.projects || []);
      const userList: UserOption[] = uData.users || [];
      setUsers(userList);
      setUserId((prev) => prev || userList[0]?.id || "");
    } catch {
      setError("Koneksi bermasalah. Daftar proyek belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (stageFilter !== "ALL" && p.status !== stageFilter) return false;
      if (!q) return true;
      return (
        (p.websiteName || p.title).toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.contactName || p.user?.name || "").toLowerCase().includes(q) ||
        (p.domain || "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "progress") return b.progress - a.progress;
      if (sortBy === "name")
        return (a.websiteName || a.title).localeCompare(
          b.websiteName || b.title
        );
      if (sortBy === "due") {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return da - db;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [projects, query, stageFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, stageFilter, sortBy]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          title: websiteName.trim(),
          websiteName: websiteName.trim(),
          packageName: packageName.trim(),
          domain: domain.trim(),
          dueDate,
          scheduleConfirmed,
          status: "DISCOVERY",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Proyek gagal dibuat.");
        return;
      }
      setModalOpen(false);
      setWebsiteName("");
      setDomain("");
      setDueDate("");
      setScheduleConfirmed(false);
      showToast("Proyek baru dibuat.", "success");
      await load();
    } catch {
      setCreateError("Koneksi bermasalah.");
    } finally {
      setCreating(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Proyek dihapus.", "success");
        setDeleteTarget(null);
        await load();
      } else {
        showToast("Gagal menghapus proyek.", "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proyek klien"
        description="Cari, filter tahap, dan buka detail proyek untuk mengelola tugas serta update."
        action={
          <Button
            onClick={() => {
              setCreateError(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Buat proyek</span>
          </Button>
        }
      />

      {/* Search, Filter Tabs, Sort */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          value={stageFilter}
          onChange={setStageFilter}
          options={[
            { id: "ALL", label: "Semua", count: projects.length },
            ...STAGE_ORDER.map((s) => ({
              id: s.key,
              label: s.label,
              count: projects.filter((p) => p.status === s.key).length,
            })),
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari proyek, klien, kode..."
              className="pl-9"
            />
          </div>
          <Select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as "updated" | "progress" | "due" | "name"
              )
            }
            aria-label="Urutkan proyek"
            className="w-auto min-w-[160px]"
          >
            <option value="updated">Terbaru diperbarui</option>
            <option value="progress">Progres tertinggi</option>
            <option value="due">Target terdekat</option>
            <option value="name">Nama A-Z</option>
          </Select>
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
          title="Tidak ada proyek yang cocok"
          description={
            projects.length === 0
              ? "Belum ada proyek klien yang dibuat."
              : "Ubah kata kunci pencarian atau pilih tahap lain."
          }
          action={
            projects.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStageFilter("ALL");
                }}
              >
                Reset filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <TableContainer>
            <Table className="min-w-[820px]">
              <TableHeader>
                <tr>
                  <TableHead>Proyek</TableHead>
                  <TableHead>Klien</TableHead>
                  <TableHead>Tahap</TableHead>
                  <TableHead className="w-[180px]">Progres</TableHead>
                  <TableHead>Target selesai</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {paged.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        href={`/admin/proyek/${p.id}`}
                        className="font-medium text-[var(--ink)] hover:text-[var(--brand)]"
                      >
                        {p.websiteName || p.title}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-secondary)]">
                        <span>{p.code}</span>
                        <span>Paket {p.packageName}</span>
                        {p.actionRequired && p.actionTitle && (
                          <Badge variant="brand">Menunggu klien</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px]">
                      <div className="font-medium text-[var(--ink)]">
                        {p.contactName || p.user?.name || "-"}
                      </div>
                      <div className="text-[12px] text-[var(--ink-secondary)]">
                        {p.contactEmail || p.user?.email || "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          !p.scheduleConfirmed
                            ? "warning"
                            : p.status === "LIVE"
                            ? "success"
                            : "secondary"
                        }
                      >
                        {p.completedAt
                          ? "Selesai"
                          : !p.scheduleConfirmed
                          ? "Menunggu jadwal"
                          : p.currentStepLabel || stageLabelOf(p.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-end text-[12px]">
                          <span className="font-medium tabular-nums text-[var(--ink)]">
                            {p.progress}%
                          </span>
                        </div>
                        <ProgressBar value={p.progress} />
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px] tabular-nums text-[var(--ink-secondary)]">
                      {p.dueDate ? formatDateID(p.dueDate) : "Belum diisi"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/proyek/${p.id}`}>Kelola</Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(p)}
                          aria-label={`Hapus ${p.websiteName || p.title}`}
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

      {/* Modal buat proyek */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat proyek klien"
        description="Daftar tugas awal per tahap akan dibuat otomatis."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
              {createError}
            </p>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="new-proj-user"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Klien
            </label>
            <Select
              id="new-proj-user"
              required
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.clientCode || u.email})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="new-proj-name"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Nama website
            </label>
            <Input
              id="new-proj-name"
              required
              value={websiteName}
              onChange={(e) => setWebsiteName(e.target.value)}
              placeholder="Contoh: Toko Kopi Nusantara"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="new-proj-pkg"
                className="text-[13px] font-medium text-[var(--ink)]"
              >
                Paket
              </label>
              <Input
                id="new-proj-pkg"
                required
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="new-proj-due"
                className="text-[13px] font-medium text-[var(--ink)]"
              >
                Target selesai
              </label>
              <Input
                id="new-proj-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="new-proj-domain"
              className="text-[13px] font-medium text-[var(--ink)]"
            >
              Domain (opsional)
            </label>
            <Input
              id="new-proj-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="tokokopi.id"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={scheduleConfirmed}
              onChange={(e) => setScheduleConfirmed(e.target.checked)}
            />
            Jadwal mulai sudah dikonfirmasi (jika belum, progres tetap 0%)
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={creating}>
              Buat proyek
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Hapus proyek "${deleteTarget?.websiteName || deleteTarget?.title || ""}"?`}
        description="Semua tugas dan riwayat update pada proyek ini akan dihapus permanen."
        confirmLabel="Hapus proyek"
        loading={deleting}
      />
    </div>
  );
}
