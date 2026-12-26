"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";

interface BusinessForm {
  businessName: string;
  legalName: string;
  about: string;
  email: string;
  phone: string;
  address: string;
  logoUrl: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  tiktok: string;
  twitter: string;
  youtube: string;
}

const EMPTY_BIZ: BusinessForm = {
  businessName: "CakraWeb",
  legalName: "PT Cakra Digital Nusantara",
  about: "",
  email: "",
  phone: "",
  address: "",
  logoUrl: "",
  instagram: "",
  facebook: "",
  linkedin: "",
  tiktok: "",
  twitter: "",
  youtube: "",
};

export default function AdminBusinessPage() {
  const [form, setForm] = useState<BusinessForm>(EMPTY_BIZ);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  useEffect(() => {
    fetch("/api/admin/business", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.business) {
          setForm({
            businessName: d.business.businessName || "",
            legalName: d.business.legalName || "",
            about: d.business.about || "",
            email: d.business.email || "",
            phone: d.business.phone || "",
            address: d.business.address || "",
            logoUrl: d.business.logoUrl || "",
            instagram: d.business.instagram || "",
            facebook: d.business.facebook || "",
            linkedin: d.business.linkedin || "",
            tiktok: d.business.tiktok || "",
            twitter: d.business.twitter || "",
            youtube: d.business.youtube || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "logo");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error || "Gagal mengunggah logo." });
        return;
      }
      setForm((prev) => ({ ...prev, logoUrl: data.url }));
      setNotice({
        ok: true,
        text: "Logo diunggah. Klik Simpan untuk menerapkan ke website.",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error || "Gagal menyimpan." });
        return;
      }
      setNotice({
        ok: true,
        text: "Data bisnis disimpan. Header, footer, invoice, dan tautan WhatsApp diperbarui.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card className="px-6 py-12 text-center text-sm text-[var(--ink-secondary)]">
        Memuat data bisnis...
      </Card>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
          Data Bisnis
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Sinkron ke header, footer, invoice, halaman auth, dan tautan WhatsApp. Ukuran logo diatur di kode.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            notice.ok
              ? "border-teal-200/80 bg-teal-50 text-teal-800"
              : "border-rose-200 bg-rose-50 text-[#8B1E2B]"
          }`}
        >
          {notice.text}
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="space-y-3 border-b border-[var(--border)] pb-6">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Logo</h2>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 w-40 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5">
                  <img
                    src={form.logoUrl || "/assets/icon/CakraIcon.png"}
                    alt="Preview Logo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border)] bg-white px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-subtle)]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {uploading ? "Mengunggah..." : "Choose File"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={handleUploadLogo}
                        disabled={uploading}
                      />
                    </label>
                    {form.logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, logoUrl: "" }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Reset
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    PNG/JPG/WEBP/GIF, maks. 4 MB.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Informasi utama
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Nama bisnis
                  </label>
                  <Input
                    required
                    value={form.businessName}
                    onChange={(e) =>
                      setForm({ ...form, businessName: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Badan hukum (opsional)
                  </label>
                  <Input
                    value={form.legalName}
                    onChange={(e) =>
                      setForm({ ...form, legalName: e.target.value })
                    }
                    placeholder="PT Cakra Digital Nusantara"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Email resmi
                  </label>
                  <Input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ink)]">
                    Nomor telepon / WhatsApp
                  </label>
                  <Input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="081234567890"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ink)]">
                  Tentang singkat (footer)
                </label>
                <Textarea
                  required
                  rows={3}
                  value={form.about}
                  onChange={(e) => setForm({ ...form, about: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ink)]">
                  Alamat (opsional)
                </label>
                <Textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Kosongkan jika tidak ditampilkan"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[var(--border)] pt-6">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Sosial media (opsional)
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  { key: "instagram", label: "Instagram" },
                  { key: "facebook", label: "Facebook" },
                  { key: "linkedin", label: "LinkedIn" },
                  { key: "tiktok", label: "TikTok" },
                  { key: "twitter", label: "X / Twitter" },
                  { key: "youtube", label: "YouTube" },
                ].map((s) => (
                  <div key={s.key} className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      {s.label}
                    </label>
                    <Input
                      value={form[s.key as keyof BusinessForm]}
                      onChange={(e) =>
                        setForm({ ...form, [s.key]: e.target.value })
                      }
                      placeholder="https://..."
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border)] pt-4">
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? "Menyimpan..." : "Simpan Data Bisnis"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
