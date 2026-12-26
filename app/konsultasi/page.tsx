"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  User,
} from "lucide-react";
import { CakraLogo } from "@/src/components/CakraLogo";
import { WHATSAPP_NUMBER } from "@/src/data/cakraweb";

export default function KonsultasiPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [projectType, setProjectType] = useState("Company Profile");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          whatsapp,
          projectType,
          source: "Halaman /konsultasi",
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengirim permintaan konsultasi.");
        return;
      }
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-[#0F172A]"
          >
            <CakraLogo className="h-8 w-8" />
            <span>CakraWeb</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#8B1E2B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:py-16">
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-sm sm:p-10">
          {done ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="mt-5 font-heading text-2xl font-bold text-[#0F172A]">
                Permintaan Konsultasi Terkirim
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#475569]">
                Terima kasih, <strong>{name}</strong>. Data Anda sudah masuk ke
                sistem CakraWeb. Tim kami akan segera menghubungi Anda via
                WhatsApp <strong>{whatsapp}</strong>.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    `Halo tim CakraWeb, saya ${name}. Saya baru mengajukan konsultasi terkait ${projectType}.\n${notes}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Lanjut Chat WhatsApp</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <Link
                  href="/"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E2E8F0] px-5 text-sm font-semibold text-[#0F172A]"
                >
                  Kembali ke Beranda
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold tracking-wide text-[#8B1E2B] uppercase">
                Konsultasi Gratis
              </p>
              <h1 className="mt-1 font-heading text-2xl font-bold text-[#0F172A] sm:text-3xl">
                Diskusikan Kebutuhan Website Anda
              </h1>
              <p className="mt-2 text-sm text-[#475569]">
                Ceritakan ide, target peluncuran, atau kendala website Anda saat
                ini. Tim solusi CakraWeb akan membantu merancangnya.
              </p>

              {error && (
                <p className="mt-4 rounded-xl border border-[#F5D0D5] bg-[#FDF2F4] px-4 py-2.5 text-xs font-medium text-[#8B1E2B]">
                  {error}
                </p>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        placeholder="Nama Anda"
                        className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A]">
                      Nomor WhatsApp *
                    </label>
                    <div className="relative mt-1.5">
                      <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="081234567890"
                        className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        placeholder="nama@email.com"
                        className="h-11 w-full rounded-xl border border-[#E2E8F0] pr-3.5 pl-10 text-sm focus:border-[#8B1E2B]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A]">
                      Jenis Proyek *
                    </label>
                    <select
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm focus:border-[#8B1E2B]"
                    >
                      <option value="Landing Page">Landing Page</option>
                      <option value="Company Profile">Company Profile</option>
                      <option value="Toko Online QRIS">Toko Online QRIS</option>
                      <option value="Aplikasi Web Kustom">
                        Aplikasi Web Kustom
                      </option>
                      <option value="Konsultasi Produk Digital">
                        Konsultasi Produk Digital
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    Ceritakan Detail Kebutuhan Anda
                  </label>
                  <textarea
                    rows={5}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Saya butuh website katalog produk dengan checkout QRIS dan panel admin untuk kelola stok..."
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] p-3.5 text-sm focus:border-[#8B1E2B]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#8B1E2B] px-6 text-sm font-semibold text-white hover:bg-[#6E1420] disabled:opacity-60"
                >
                  {submitting ? "Mengirim..." : "Kirim Permintaan Konsultasi"}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
