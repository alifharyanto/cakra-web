"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AlertCircle, ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { CakraLogo } from "@/src/components/CakraLogo";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Login Google belum dikonfigurasi. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env.local.",
  google_cancelled: "Proses login Google dibatalkan.",
  google_invalid_state: "Sesi verifikasi Google kedaluwarsa. Silakan coba lagi.",
  google_token_failed: "Gagal memverifikasi kode login dari Google.",
  google_profile_failed: "Gagal membaca profil akun Google Anda.",
  google_server_error: "Terjadi kendala saat menghubungkan akun Google ke TiDB.",
};

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function AuthLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";
  const queryError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    queryError ? ERROR_MESSAGES[queryError] ?? "Gagal masuk dengan Google." : null
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Email atau password tidak sesuai.");
        return;
      }

      const target =
        nextPath && nextPath.startsWith("/")
          ? nextPath
          : data.user?.role === "ADMIN"
          ? "/admin"
          : "/dashboard";

      if (data.user && !data.user.profileCompleted) {
        router.push(`/auth/register/form-detail?next=${encodeURIComponent(target)}`);
      } else {
        router.push(target);
      }
      router.refresh();
    } catch {
      setError("Tidak dapat menghubungi server. Silakan coba lagi.");
    } finally {
      setLoading(false);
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
            className="text-sm font-semibold text-[#475569] hover:text-[#8B1E2B]"
          >
            ← Kembali ke Beranda
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="grid w-full max-w-[920px] overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-sm lg:grid-cols-12">
          <div className="hidden flex-col justify-between bg-gradient-to-br from-[#8B1E2B] via-[#741622] to-[#5A1019] p-10 text-white lg:col-span-5 lg:flex">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-rose-100">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Portal CakraWeb</span>
              </div>
              <h1 className="mt-6 font-heading text-3xl font-bold leading-tight">
                Satu Akun untuk Checkout, Source Code, Proyek &amp; CS Langsung.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-rose-100">
                Masuk dengan email &amp; password atau akun Google Anda untuk
                mengakses seluruh pembelian produk digital, faktur resmi, dan
                progres website Anda.
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 text-xs leading-relaxed text-rose-100">
              <div className="font-semibold text-white">Pembayaran Midtrans QRIS</div>
              <p className="mt-1">
                Semua transaksi diverifikasi otomatis oleh Midtrans Production
                dan langsung membuka akses source code / proyek Anda.
              </p>
            </div>
          </div>

          <div className="p-7 sm:p-10 lg:col-span-7">
            <h2 className="font-heading text-2xl font-bold text-[#0F172A]">
              Masuk ke CakraWeb
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Belum punya akun?{" "}
              <Link
                href={
                  nextPath
                    ? `/auth/register?next=${encodeURIComponent(nextPath)}`
                    : "/auth/register"
                }
                className="font-semibold text-[#8B1E2B] hover:underline"
              >
                Daftar sekarang
              </Link>
            </p>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F5D0D5] bg-[#FDF2F4] px-4 py-3 text-xs font-medium text-[#8B1E2B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <a
              href={`/api/auth/google?next=${encodeURIComponent(
                nextPath || "/dashboard"
              )}`}
              className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
            >
              <GoogleIcon />
              <span>Masuk dengan Google</span>
            </a>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-[#E2E8F0]" />
              <span>atau login langsung</span>
              <span className="h-px flex-1 bg-[#E2E8F0]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] focus:border-[#8B1E2B]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password Anda"
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white pr-3.5 pl-10 text-sm text-[#0F172A] focus:border-[#8B1E2B]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6E1420] disabled:opacity-60"
              >
                <span>{loading ? "Memproses..." : "Login"}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm text-[#475569]">
          Memuat halaman login...
        </div>
      }
    >
      <AuthLoginContent />
    </Suspense>
  );
}
