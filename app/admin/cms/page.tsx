"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

interface TestimonialRow {
  id: string;
  initials: string;
  avatarTone: "maroon" | "dark";
  name: string;
  roleCompany: string;
  quote: string;
  sortOrder: number;
  isActive: boolean;
}

interface SettingRow {
  key: string;
  label: string;
  value: string;
}

export default function AdminCmsPage() {
  const [tab, setTab] = useState<"faq" | "testimoni" | "settings">("faq");
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRow[]>([]);
  const [settings, setSettings] = useState<SettingRow[]>([]);

  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");

  const [tName, setTName] = useState("");
  const [tRole, setTRole] = useState("");
  const [tQuote, setTQuote] = useState("");
  const [tInitials, setTInitials] = useState("");

  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [fRes, tRes, sRes] = await Promise.all([
      fetch("/api/admin/faqs", { cache: "no-store" }),
      fetch("/api/admin/testimonials", { cache: "no-store" }),
      fetch("/api/admin/settings", { cache: "no-store" }),
    ]);
    const [fData, tData, sData] = await Promise.all([
      fRes.json(),
      tRes.json(),
      sRes.json(),
    ]);
    setFaqs(fData.faqs || []);
    setTestimonials(tData.testimonials || []);
    setSettings(sData.settings || []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/faqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: faqQ,
        answer: faqA,
        sortOrder: faqs.length + 1,
        isActive: true,
      }),
    });
    if (res.ok) {
      setFaqQ("");
      setFaqA("");
      flash("FAQ ditambahkan.");
      await loadAll();
    }
  };

  const deleteFaq = async (id: string) => {
    if (!confirm("Hapus FAQ ini?")) return;
    await fetch(`/api/admin/faqs/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const addTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    const initials =
      tInitials.trim() ||
      tName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
    const res = await fetch("/api/admin/testimonials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tName,
        roleCompany: tRole,
        quote: tQuote,
        initials,
        avatarTone: testimonials.length % 2 === 0 ? "maroon" : "dark",
        sortOrder: testimonials.length + 1,
        isActive: true,
      }),
    });
    if (res.ok) {
      setTName("");
      setTRole("");
      setTQuote("");
      setTInitials("");
      flash("Testimoni ditambahkan.");
      await loadAll();
    }
  };

  const deleteTestimonial = async (id: string) => {
    if (!confirm("Hapus testimoni ini?")) return;
    await fetch(`/api/admin/testimonials/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings }),
    });
    if (res.ok) {
      flash("Pengaturan situs disimpan.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
            CMS Konten
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Kelola FAQ, testimoni klien, dan pengaturan global situs.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
          {[
            { id: "faq", label: "FAQ" },
            { id: "testimoni", label: "Testimoni" },
            { id: "settings", label: "Pengaturan" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as "faq" | "testimoni" | "settings")}
              className={`cursor-pointer rounded-[8px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                tab === t.id
                  ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-teal-200/80 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-800">
          {notice}
        </div>
      )}

      {tab === "faq" && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-5">
              <form onSubmit={addFaq} className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Tambah FAQ
                </h2>
                <Input
                  required
                  placeholder="Pertanyaan..."
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                />
                <Textarea
                  required
                  rows={3}
                  placeholder="Jawaban..."
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Tambah FAQ
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="divide-y divide-[var(--border)] overflow-hidden">
            {faqs.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-[var(--ink-secondary)]">
                Belum ada FAQ.
              </p>
            ) : (
              faqs.map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      {f.question}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {f.answer}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="shrink-0 text-[var(--ink-secondary)] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => deleteFaq(f.id)}
                    aria-label="Hapus FAQ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {tab === "testimoni" && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-5">
              <form onSubmit={addTestimonial} className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Tambah Testimoni
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    required
                    placeholder="Nama klien"
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Jabatan, perusahaan"
                    value={tRole}
                    onChange={(e) => setTRole(e.target.value)}
                  />
                  <Input
                    placeholder="Inisial (opsional)"
                    maxLength={3}
                    value={tInitials}
                    onChange={(e) => setTInitials(e.target.value)}
                  />
                </div>
                <Textarea
                  required
                  rows={2}
                  placeholder="Kutipan ulasan klien..."
                  value={tQuote}
                  onChange={(e) => setTQuote(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Testimoni
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {testimonials.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col justify-between gap-4 p-5"
              >
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  &ldquo;{item.quote}&rdquo;
                </p>
                <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--ink)]">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {item.roleCompany}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="text-[var(--ink-secondary)] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => deleteTestimonial(item.id)}
                    aria-label="Hapus testimoni"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={saveSettings} className="space-y-4">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Pengaturan Global
              </h2>
              {settings.length === 0 ? (
                <p className="text-sm text-[var(--ink-secondary)]">
                  Belum ada pengaturan di database. Jalankan{" "}
                  <code>npm run db:seed</code> untuk mengisi data awal.
                </p>
              ) : (
                <>
                  {settings.map((s, idx) => (
                    <div key={s.key} className="space-y-1.5">
                      <label className="text-xs font-medium text-[var(--ink)]">
                        {s.label}{" "}
                        <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                          ({s.key})
                        </span>
                      </label>
                      <Input
                        value={s.value}
                        onChange={(e) => {
                          const next = [...settings];
                          next[idx] = { ...s, value: e.target.value };
                          setSettings(next);
                        }}
                      />
                    </div>
                  ))}
                  <Button type="submit" size="sm">
                    <Save className="h-3.5 w-3.5" />
                    Simpan Pengaturan
                  </Button>
                </>
              )}
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
