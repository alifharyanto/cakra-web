"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Mail, Phone, User } from "lucide-react";
import { CakraLogo } from "@/src/components/CakraLogo";

function FormDetailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d.user) {
          router.replace("/auth/login");
          return;
        }
        setName(d.user.name || "");
        setEmail(d.user.email || "");
        setPhone(d.user.phone || "");
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (phone.replace(/\D/g, "").length < 9) {
      setError("Nomor WhatsApp aktif wajib diisi (minimal 9 digit).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/form-detail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan data.");
        return;
      }
      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm text-[#475569]">
        Memuat detail akun...
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8FAFC] px-5 py-12">
      <div className="w-full max-w-[480px] rounded-3xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2.5 font-heading text-lg font-bold text-[#0F172A]">
          <CakraLogo className="h-8 w-8" />
          <span>CakraWeb</span>
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Login Google Berhasil</span>
        </div>

        <h1 className="mt-3 font-heading text-2xl font-bold text-[#0F172A]">
          Lengkapi Data Akun Anda
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Agar checkout produk digital &amp; koordinasi CS berjalan lancar,
          lengkapi nama lengkap, email, dan nomor WhatsApp aktif Anda.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#F5D0D5] bg-[#FDF2F4] px-3.5 py-2.5 text-xs font-medium text-[#8B1E2B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">
              Nama Lengkap *
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">
              Email *
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">
              Nomor WhatsApp Aktif *
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white hover:bg-[#6E1420] disabled:opacity-60"
          >
            <span>{saving ? "Menyimpan..." : "Simpan & Lanjutkan"}</span>
            {!saving && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function FormDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm text-[#475569]">
          Memuat form detail...
        </div>
      }
    >
      <FormDetailContent />
    </Suspense>
  );
}
