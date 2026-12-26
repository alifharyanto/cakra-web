"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";
import { formatRupiah } from "@/src/lib/format";

interface TierRow {
  id: string;
  slug: string;
  name: string;
  target: string;
  priceLabel: string;
  checkoutPrice: number;
  checkoutLabel: string;
  periodNote: string;
  popular: boolean;
  description: string;
  features: string[];
  ctaLabel: string;
  isCustomLink: boolean;
  isActive: boolean;
  sortOrder: number;
}

const EMPTY_TIER = {
  name: "",
  target: "",
  priceLabel: "Rp 2.500.000",
  checkoutPrice: 1000000,
  checkoutLabel: "DP Awal 40%",
  periodNote: "Sekali bayar, 14 hari kerja",
  popular: false,
  description: "",
  featuresText:
    "Desain responsif mobile\nOptimasi SEO dasar\nTombol WhatsApp langsung",
  ctaLabel: "Pilih Paket",
  isCustomLink: false,
  isActive: true,
  sortOrder: 0,
};

export default function AdminPricingPage() {
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_TIER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pricing", { cache: "no-store" });
      const data = await res.json();
      setTiers(data.tiers || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_TIER);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (t: TierRow) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      target: t.target,
      priceLabel: t.priceLabel,
      checkoutPrice: t.checkoutPrice || 550000,
      checkoutLabel: t.checkoutLabel || "Pembayaran Awal",
      periodNote: t.periodNote,
      popular: t.popular,
      description: t.description,
      featuresText: Array.isArray(t.features) ? t.features.join("\n") : "",
      ctaLabel: t.ctaLabel,
      isCustomLink: t.isCustomLink,
      isActive: t.isActive,
      sortOrder: t.sortOrder,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        target: form.target,
        priceLabel: form.priceLabel,
        checkoutPrice: Number(form.checkoutPrice),
        checkoutLabel: form.checkoutLabel,
        periodNote: form.periodNote,
        popular: form.popular,
        description: form.description,
        features: form.featuresText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        ctaLabel: form.ctaLabel,
        isCustomLink: form.isCustomLink,
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder),
      };
      const res = await fetch(
        editingId ? `/api/admin/pricing/${editingId}` : "/api/admin/pricing",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan paket harga.");
        return;
      }
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus paket "${name}"?`)) return;
    await fetch(`/api/admin/pricing/${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
            Paket Harga
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Atur label harga tampilan dan nominal checkout QRIS.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          Tambah Paket
        </Button>
      </div>

      {loading ? (
        <Card className="px-6 py-12 text-center text-sm text-[var(--ink-secondary)]">
          Memuat paket harga...
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tiers.map((t) => (
            <Card
              key={t.id}
              className={`flex flex-col justify-between p-5 ${
                t.popular ? "border-[#8B1E2B]" : ""
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--ink)]">
                      {t.name}
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">{t.target}</p>
                  </div>
                  {t.popular && <Badge variant="brand">Populer</Badge>}
                </div>
                <div className="mt-3.5 border-y border-[var(--border)] py-3">
                  <div className="text-lg font-semibold text-[var(--ink)]">
                    {t.priceLabel}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    QRIS: {formatRupiah(t.checkoutPrice)} ({t.checkoutLabel})
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[var(--ink)]">
                  {(Array.isArray(t.features) ? t.features : []).map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B1E2B]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-4 flex justify-end gap-1.5 border-t border-[var(--border)] pt-3.5">
                <Button variant="outline" size="sm" onClick={() => openEdit(t)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="text-[var(--ink-secondary)] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => handleDelete(t.id, t.name)}
                  aria-label={`Hapus ${t.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-float)]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-white px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {editingId ? "Edit paket harga" : "Tambah paket harga"}
              </h2>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-5">
              {error && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-[#8B1E2B]">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Nama paket
                  </label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Target pengguna
                  </label>
                  <Input
                    required
                    value={form.target}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Label harga
                  </label>
                  <Input
                    required
                    value={form.priceLabel}
                    onChange={(e) =>
                      setForm({ ...form, priceLabel: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Keterangan durasi
                  </label>
                  <Input
                    required
                    value={form.periodNote}
                    onChange={(e) =>
                      setForm({ ...form, periodNote: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Nominal checkout QRIS (Rp)
                  </label>
                  <Input
                    type="number"
                    min={1000}
                    required
                    value={form.checkoutPrice}
                    onChange={(e) =>
                      setForm({ ...form, checkoutPrice: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Label tagihan QRIS
                  </label>
                  <Input
                    required
                    value={form.checkoutLabel}
                    onChange={(e) =>
                      setForm({ ...form, checkoutLabel: e.target.value })
                    }
                    placeholder="DP Awal 40%"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Deskripsi
                  </label>
                  <Textarea
                    rows={2}
                    required
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Daftar fitur (1 baris per fitur)
                  </label>
                  <Textarea
                    rows={4}
                    value={form.featuresText}
                    onChange={(e) =>
                      setForm({ ...form, featuresText: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Teks tombol CTA
                  </label>
                  <Input
                    required
                    value={form.ctaLabel}
                    onChange={(e) =>
                      setForm({ ...form, ctaLabel: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Urutan tampil
                  </label>
                  <Input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm({ ...form, sortOrder: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs font-medium text-[var(--ink)]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.popular}
                    onChange={(e) =>
                      setForm({ ...form, popular: e.target.checked })
                    }
                  />
                  Tandai populer
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isCustomLink}
                    onChange={(e) =>
                      setForm({ ...form, isCustomLink: e.target.checked })
                    }
                  />
                  Arahkan ke /custom-pack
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
              <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan Paket"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
