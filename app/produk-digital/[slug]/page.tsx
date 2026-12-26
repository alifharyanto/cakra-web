"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FolderArchive,
  GitBranch,
  Loader2,
  Plus,
} from "lucide-react";
import { FloatingWhatsApp } from "@/src/components/FloatingWhatsApp";
import { Navbar } from "@/src/components/Navbar";
import { PreFooterAndFooter } from "@/src/components/PreFooterAndFooter";
import { formatRupiah } from "@/src/lib/format";

interface ProductDetailPayload {
  product: {
    id: string;
    slug: string;
    name: string;
    category: string;
    priceNumber: number;
    priceLabel: string;
    summary: string;
    description: string;
    imageUrl: string;
    imageAlt: string;
    demoUrl: string;
    sourceType: "ZIP" | "GITHUB";
    includes: string[];
  };
  addons: Array<{
    id: string;
    name: string;
    description: string | null;
    priceNumber: number;
  }>;
}

function ProductDetailContent() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [data, setData] = useState<ProductDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    fetch(`/api/products/${params.slug}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [params.slug]);

  const handleBuy = async () => {
    if (!data) return;
    setBuying(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "DIGITAL_PRODUCT",
          itemSlug: data.product.slug,
        }),
      });
      if (res.status === 401) {
        router.push(
          `/auth/login?next=${encodeURIComponent(
            `/produk-digital/${params.slug}`
          )}`
        );
        return;
      }
      const json = await res.json();
      if (res.ok && json.redirectUrl) {
        router.push(json.redirectUrl);
      } else {
        alert(json.error || "Gagal memulai checkout.");
      }
    } finally {
      setBuying(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white">
      <Navbar />

      <main className="mx-auto max-w-[1160px] px-5 py-12 sm:px-8 sm:py-16">
        <Link
          href="/produk-digital"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#8B1E2B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Katalog Produk</span>
        </Link>

        {loading ? (
          <div className="py-20 text-center text-sm text-[#475569]">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#8B1E2B]" />
            <p className="mt-3">Memuat detail produk...</p>
          </div>
        ) : !data ? (
          <div className="mt-10 rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-12 text-center">
            <h1 className="font-heading text-xl font-bold text-[#0F172A]">
              Produk Tidak Ditemukan
            </h1>
            <Link
              href="/produk-digital"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white"
            >
              Lihat Semua Produk
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Left Image & Full Description */}
            <div className="space-y-6 lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <img
                  src={data.product.imageUrl}
                  alt={data.product.imageAlt}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>

              <div className="space-y-3">
                <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                  Deskripsi Produk
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#475569]">
                  {data.product.description}
                </p>
              </div>

              {data.addons.length > 0 && (
                <div className="space-y-3 border-t border-[#E2E8F0] pt-6">
                  <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                    Opsi Tambahan Tersedia saat Checkout
                  </h2>
                  <div className="space-y-2.5">
                    {data.addons.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-start justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                      >
                        <div className="flex items-start gap-2.5">
                          <Plus className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]" />
                          <div>
                            <div className="text-sm font-bold text-[#0F172A]">
                              {a.name}
                            </div>
                            {a.description && (
                              <p className="text-xs text-[#475569]">
                                {a.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 font-heading text-sm font-bold tabular-nums text-[#8B1E2B]">
                          +{formatRupiah(a.priceNumber)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Sticky Buy Box */}
            <aside className="lg:col-span-5">
              <div className="sticky top-24 space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FDF2F4] px-3 py-1 text-xs font-semibold text-[#8B1E2B]">
                    {data.product.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F172A]">
                    {data.product.sourceType === "GITHUB" ? (
                      <GitBranch className="h-3.5 w-3.5" />
                    ) : (
                      <FolderArchive className="h-3.5 w-3.5" />
                    )}
                    <span>{data.product.sourceType}</span>
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-bold leading-snug text-[#0F172A]">
                  {data.product.name}
                </h1>
                <p className="text-sm text-[#475569]">{data.product.summary}</p>

                <div className="border-y border-[#E2E8F0] py-4">
                  <div className="text-xs text-[#475569]">Harga Lisensi</div>
                  <div className="font-heading text-3xl font-bold tabular-nums text-[#8B1E2B]">
                    {data.product.priceLabel}
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-[#0F172A]">
                  {data.product.includes.map((inc) => (
                    <li key={inc} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8B1E2B]" />
                      <span>{inc}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    disabled={buying}
                    onClick={handleBuy}
                    className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6E1420] disabled:opacity-60"
                  >
                    <span>
                      {buying ? "Menyiapkan Checkout..." : "Beli Sekarang"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  {data.product.demoUrl && (
                    <a
                      href={data.product.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#0F172A] hover:border-[#8B1E2B]/40 hover:text-[#8B1E2B]"
                    >
                      <span>Buka Live Demo</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>

                <p className="rounded-xl bg-[#F8FAFC] p-3 text-center text-xs text-[#475569]">
                  Source Code akan diberikan lewat panel akun klien.
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <PreFooterAndFooter onOpenConsultation={() => router.push("/konsultasi")} />
      <FloatingWhatsApp />
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-white text-sm text-[#475569]">
          Memuat detail produk...
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}
