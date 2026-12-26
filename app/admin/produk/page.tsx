"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ImagePlus, Pencil, Plus, Search, Trash2, Wand2 } from "lucide-react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { MarkdownRenderer } from "@/src/components/MarkdownRenderer";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { ConfirmDialog, Dialog } from "@/src/components/ui/dialog";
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
import { Textarea } from "@/src/components/ui/textarea";
import { useToast } from "@/src/components/ui/toast";
import { formatRupiah } from "@/src/lib/format";
import { buildInstallTutorialTemplate } from "@/src/lib/tutorials";

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceNumber: number;
  priceLabel: string;
  summary: string;
  description: string | null;
  imageUrl: string;
  imageAlt: string;
  demoUrl: string;
  downloadUrl: string | null;
  sourceType: "ZIP" | "GITHUB";
  sourceUrl: string | null;
  installTutorial: string | null;
  includes: string[];
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

interface AddonRow {
  id: string;
  productId: string | null;
  name: string;
  description: string | null;
  priceNumber: number;
  isActive: boolean;
  sortOrder: number;
  product?: { id: string; name: string } | null;
}

const EMPTY_FORM = {
  name: "",
  category: "Template Website",
  priceNumber: 250000,
  summary: "",
  description: "",
  imageUrl:
    "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
  imageAlt: "Pratinjau produk digital CakraWeb",
  demoUrl: "https://demo.cakraweb.id",
  sourceType: "ZIP" as "ZIP" | "GITHUB",
  sourceUrl: "",
  installTutorial: "",
  includesText: "Full Source Code\nPanduan Instalasi\nLisensi Komersial",
  isFeatured: false,
  isActive: true,
  sortOrder: 0,
};

const EMPTY_ADDON = {
  productId: "",
  name: "",
  description: "",
  priceNumber: 250000,
  isActive: true,
  sortOrder: 0,
};

const PAGE_SIZE = 8;

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [addons, setAddons] = useState<AddonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewTutorial, setPreviewTutorial] = useState(false);

  const [addonModalOpen, setAddonModalOpen] = useState(false);
  const [editingAddonId, setEditingAddonId] = useState<string | null>(null);
  const [addonForm, setAddonForm] = useState(EMPTY_ADDON);

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "product" | "addon";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, aRes] = await Promise.all([
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/addons", { cache: "no-store" }),
      ]);
      if (!pRes.ok) {
        setError("Produk gagal dimuat.");
        return;
      }
      const [pData, aData] = await Promise.all([pRes.json(), aRes.json()]);
      setProducts(pData.products || []);
      setAddons(aData.addons || []);
    } catch {
      setError("Koneksi bermasalah. Produk belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter)
        return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, query, categoryFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, categoryFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleUploadProductImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "product");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal mengunggah gambar produk.");
        return;
      }
      setForm((prev) => ({
        ...prev,
        imageUrl: data.url,
        imageAlt: prev.name || prev.imageAlt,
      }));
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setPreviewTutorial(false);
    setModalOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      priceNumber: p.priceNumber,
      summary: p.summary,
      description: p.description || "",
      imageUrl: p.imageUrl,
      imageAlt: p.imageAlt,
      demoUrl: p.demoUrl,
      sourceType: p.sourceType || "ZIP",
      sourceUrl: p.sourceUrl || p.downloadUrl || "",
      installTutorial: p.installTutorial || "",
      includesText: Array.isArray(p.includes) ? p.includes.join("\n") : "",
      isFeatured: p.isFeatured,
      isActive: p.isActive,
      sortOrder: p.sortOrder,
    });
    setFormError(null);
    setPreviewTutorial(false);
    setModalOpen(true);
  };

  const applyTutorialTemplate = (type: "ZIP" | "GITHUB") => {
    setForm((prev) => ({
      ...prev,
      sourceType: type,
      installTutorial: buildInstallTutorialTemplate(
        type,
        prev.name,
        prev.sourceUrl
      ),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category: form.category,
        priceNumber: Number(form.priceNumber),
        priceLabel: formatRupiah(Number(form.priceNumber)),
        summary: form.summary,
        description: form.description,
        imageUrl: form.imageUrl,
        imageAlt: form.imageAlt,
        demoUrl: form.demoUrl,
        sourceType: form.sourceType,
        sourceUrl: form.sourceUrl,
        downloadUrl: form.sourceUrl,
        installTutorial: form.installTutorial,
        includes: form.includesText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        isFeatured: form.isFeatured,
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder),
      };
      const res = await fetch(
        editingId ? `/api/admin/products/${editingId}` : "/api/admin/products",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan produk.");
        return;
      }
      setModalOpen(false);
      showToast(editingId ? "Produk diperbarui." : "Produk ditambahkan.", "success");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(
      editingAddonId
        ? `/api/admin/addons/${editingAddonId}`
        : "/api/admin/addons",
      {
        method: editingAddonId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: addonForm.productId || null,
          name: addonForm.name,
          description: addonForm.description,
          priceNumber: Number(addonForm.priceNumber),
          isActive: addonForm.isActive,
          sortOrder: Number(addonForm.sortOrder),
        }),
      }
    );
    if (res.ok) {
      setAddonModalOpen(false);
      showToast("Add-on disimpan.", "success");
      await load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const url =
        deleteTarget.kind === "product"
          ? `/api/admin/products/${deleteTarget.id}`
          : `/api/admin/addons/${deleteTarget.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (res.ok) {
        showToast("Item dihapus.", "success");
        setDeleteTarget(null);
        await load();
      } else {
        showToast("Gagal menghapus item.", "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Produk digital"
        description="Kelola katalog produk, link source code, panduan instalasi Markdown, dan add-on checkout."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Tambah produk</span>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama produk..."
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori"
          className="w-full sm:w-56"
        >
          <option value="ALL">Semua kategori</option>
          <option value="Template Website">Template Website</option>
          <option value="Sistem & Aplikasi">Sistem &amp; Aplikasi</option>
          <option value="UI Kit & Komponen">UI Kit &amp; Komponen</option>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-14 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Produk tidak ditemukan"
          description="Tambahkan produk baru atau ubah kata kunci pencarian."
        />
      ) : (
        <>
          <TableContainer>
            <Table className="min-w-[760px]">
              <TableHeader>
                <tr>
                  <TableHead>Produk</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Harga</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {paged.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <img
                          src={p.imageUrl}
                          alt={p.imageAlt}
                          className="h-11 w-16 shrink-0 rounded-[8px] border border-[var(--border)] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[var(--ink)]">
                            {p.name}
                          </div>
                          <div className="text-[12px] text-[var(--ink-secondary)]">
                            {p.category} / {p.slug}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.sourceType}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-[var(--ink)]">
                      {p.priceLabel}
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.isActive ? "success" : "secondary"}>
                        {p.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "product",
                              id: p.id,
                              name: p.name,
                            })
                          }
                          aria-label={`Hapus ${p.name}`}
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

      {/* Add-ons Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[var(--ink)]">
              Opsi tambahan checkout
            </h2>
            <p className="text-[14px] text-[var(--ink-secondary)]">
              Berlaku untuk semua produk atau khusus produk tertentu.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingAddonId(null);
              setAddonForm(EMPTY_ADDON);
              setAddonModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Tambah add-on</span>
          </Button>
        </div>

        {addons.length === 0 ? (
          <EmptyState
            title="Belum ada add-on"
            description="Tambahkan opsi seperti jasa hosting siap pakai untuk ditampilkan di halaman checkout."
          />
        ) : (
          <TableContainer>
            <Table className="min-w-[640px]">
              <TableHeader>
                <tr>
                  <TableHead>Nama opsi</TableHead>
                  <TableHead>Cakupan</TableHead>
                  <TableHead className="text-right">Biaya</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {addons.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="font-medium text-[var(--ink)]">
                        {a.name}
                      </div>
                      {a.description && (
                        <div className="text-[12px] text-[var(--ink-secondary)]">
                          {a.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-[13px] text-[var(--ink-secondary)]">
                      {a.product ? a.product.name : "Semua produk"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      +{formatRupiah(a.priceNumber)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.isActive ? "success" : "secondary"}>
                        {a.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingAddonId(a.id);
                            setAddonForm({
                              productId: a.productId || "",
                              name: a.name,
                              description: a.description || "",
                              priceNumber: a.priceNumber,
                              isActive: a.isActive,
                              sortOrder: a.sortOrder,
                            });
                            setAddonModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "addon",
                              id: a.id,
                              name: a.name,
                            })
                          }
                          aria-label={`Hapus ${a.name}`}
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
        )}
      </section>

      {/* Product Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit produk digital" : "Tambah produk digital"}
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Nama produk
              </label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Kategori
              </label>
              <Select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="Template Website">Template Website</option>
                <option value="Sistem & Aplikasi">Sistem &amp; Aplikasi</option>
                <option value="UI Kit & Komponen">UI Kit &amp; Komponen</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Harga (Rp)
              </label>
              <Input
                type="number"
                min={0}
                required
                value={form.priceNumber}
                onChange={(e) =>
                  setForm({ ...form, priceNumber: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Ringkasan singkat
              </label>
              <Textarea
                rows={2}
                required
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Deskripsi lengkap
              </label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Format source code
              </label>
              <Select
                value={form.sourceType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sourceType: e.target.value as "ZIP" | "GITHUB",
                  })
                }
              >
                <option value="ZIP">File ZIP</option>
                <option value="GITHUB">Repository GitHub</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Link source code
              </label>
              <Input
                required
                value={form.sourceUrl}
                onChange={(e) =>
                  setForm({ ...form, sourceUrl: e.target.value })
                }
                placeholder="https://github.com/... atau link ZIP"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[var(--ink)]">
                  Tutorial instalasi (Markdown)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyTutorialTemplate("ZIP")}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Template ZIP
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyTutorialTemplate("GITHUB")}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Template GitHub
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewTutorial((v) => !v)}
                  >
                    {previewTutorial ? "Edit MD" : "Pratinjau"}
                  </Button>
                </div>
              </div>
              {previewTutorial ? (
                <div className="max-h-60 overflow-y-auto rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
                  <MarkdownRenderer
                    content={form.installTutorial || "*Belum ada isi tutorial.*"}
                  />
                </div>
              ) : (
                <Textarea
                  rows={6}
                  value={form.installTutorial}
                  onChange={(e) =>
                    setForm({ ...form, installTutorial: e.target.value })
                  }
                  className="font-mono text-[12px]"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Gambar produk
              </label>
              <div className="flex items-center gap-3">
                {form.imageUrl && (
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    className="h-10 w-16 shrink-0 rounded-[8px] border border-[var(--border)] object-cover"
                  />
                )}
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploadingImage ? "Mengunggah..." : "Choose File"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleUploadProductImage}
                    disabled={uploadingImage}
                  />
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                URL demo
              </label>
              <Input
                type="url"
                required
                value={form.demoUrl}
                onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Isi paket (1 baris per poin)
              </label>
              <Textarea
                rows={3}
                value={form.includesText}
                onChange={(e) =>
                  setForm({ ...form, includesText: e.target.value })
                }
              />
            </div>
            <div className="flex items-center gap-5 text-[13px] text-[var(--ink)]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) =>
                    setForm({ ...form, isFeatured: e.target.checked })
                  }
                />
                Unggulan beranda
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                Aktif
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Simpan produk
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add-on Modal */}
      <Dialog
        open={addonModalOpen}
        onClose={() => setAddonModalOpen(false)}
        title={editingAddonId ? "Edit add-on" : "Tambah add-on"}
        className="max-w-md"
      >
        <form onSubmit={handleSaveAddon} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--ink)]">
              Berlaku untuk
            </label>
            <Select
              value={addonForm.productId}
              onChange={(e) =>
                setAddonForm({ ...addonForm, productId: e.target.value })
              }
            >
              <option value="">Semua produk digital</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--ink)]">
              Nama opsi
            </label>
            <Input
              required
              value={addonForm.name}
              onChange={(e) =>
                setAddonForm({ ...addonForm, name: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--ink)]">
              Harga tambahan (Rp)
            </label>
            <Input
              type="number"
              min={0}
              required
              value={addonForm.priceNumber}
              onChange={(e) =>
                setAddonForm({
                  ...addonForm,
                  priceNumber: Number(e.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--ink)]">
              Keterangan
            </label>
            <Textarea
              rows={2}
              value={addonForm.description}
              onChange={(e) =>
                setAddonForm({ ...addonForm, description: e.target.value })
              }
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink)]">
            <input
              type="checkbox"
              checked={addonForm.isActive}
              onChange={(e) =>
                setAddonForm({ ...addonForm, isActive: e.target.checked })
              }
            />
            Aktif di checkout
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddonModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit">Simpan add-on</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Hapus "${deleteTarget?.name || ""}"?`}
        description="Data yang sudah dihapus tidak dapat dikembalikan."
        confirmLabel="Hapus"
        loading={deleting}
      />
    </div>
  );
}
