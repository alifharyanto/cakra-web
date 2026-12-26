"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { CakraLogo } from "@/src/components/CakraLogo";
import { formatRupiah } from "@/src/lib/format";

interface CheckoutPayload {
  checkout: {
    id: string;
    sessionToken: string;
    itemType: "DIGITAL_PRODUCT" | "WEB_SERVICE";
    itemSlug: string;
    baseAmount: number;
    addonsAmount: number;
    totalAmount: number;
    selectedAddonIds: string[];
    websiteName: string | null;
    projectDescription: string | null;
    contactName: string;
    contactEmail: string;
    contactWhatsapp: string;
    qrisUrl: string | null;
    qrisString: string | null;
    status: string;
    orderInvoiceNumber: string | null;
  };
  product: {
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
    sourceType: "ZIP" | "GITHUB";
    includes: string[];
  } | null;
  addons: Array<{
    id: string;
    name: string;
    description: string | null;
    priceNumber: number;
  }>;
  pricingTier: {
    id: string;
    slug: string;
    name: string;
    target: string;
    priceLabel: string;
    checkoutPrice: number;
    checkoutLabel: string;
    periodNote: string;
    description: string;
    features: string[];
  } | null;
  midtransReady: boolean;
  user: {
    name: string;
    email: string;
    phone: string | null;
  };
}

function CheckoutContent() {
  const params = useParams<{ session: string; item: string }>();
  const router = useRouter();

  const [data, setData] = useState<CheckoutPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Digital product add-ons
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

  // Web service form
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [websiteName, setWebsiteName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");

  // Payment state
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [qrisUrl, setQrisUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("DRAFT");
  const [checking, setChecking] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/checkout/${params.session}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.replace(
          `/auth/login?next=${encodeURIComponent(
            `/checkout/${params.session}/${params.item}`
          )}`
        );
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Sesi checkout tidak ditemukan.");
        return;
      }
      setData(json);
      setSelectedAddons(json.checkout.selectedAddonIds || []);
      setContactName(json.checkout.contactName || json.user.name || "");
      setContactEmail(json.checkout.contactEmail || json.user.email || "");
      setContactWhatsapp(json.checkout.contactWhatsapp || json.user.phone || "");
      setWebsiteName(json.checkout.websiteName || "");
      setProjectDescription(json.checkout.projectDescription || "");
      setQrisUrl(json.checkout.qrisUrl);
      setStatus(json.checkout.status);

      if (json.checkout.status === "PAID") {
        router.replace(
          json.checkout.itemType === "WEB_SERVICE"
            ? "/dashboard/proyek"
            : "/dashboard/pembelian"
        );
      }
    } catch {
      setError("Gagal memuat sesi checkout.");
    } finally {
      setLoading(false);
    }
  }, [params.item, params.session, router]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch(`/api/checkout/${params.session}/status`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setStatus(json.status);
      if (json.status === "PAID") {
        router.push(
          json.itemType === "WEB_SERVICE"
            ? "/dashboard/proyek"
            : "/dashboard/pembelian"
        );
        router.refresh();
      }
    } finally {
      setChecking(false);
    }
  }, [params.session, router]);

  useEffect(() => {
    if (status !== "WAITING_PAYMENT") return;
    const timer = setInterval(checkStatus, 4500);
    return () => clearInterval(timer);
  }, [checkStatus, status]);

  const toggleAddon = (id: string) => {
    if (status === "WAITING_PAYMENT") return;
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const baseAmount =
    data?.checkout.itemType === "DIGITAL_PRODUCT"
      ? data.product?.priceNumber ?? 0
      : data?.pricingTier?.checkoutPrice ?? 0;

  const addonsTotal =
    data?.addons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((sum, a) => sum + a.priceNumber, 0) ?? 0;

  const grandTotal =
    status === "WAITING_PAYMENT" && data
      ? data.checkout.totalAmount
      : baseAmount + addonsTotal;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setPayError(null);
    setPaying(true);
    try {
      const payload =
        data.checkout.itemType === "DIGITAL_PRODUCT"
          ? { selectedAddonIds: selectedAddons }
          : {
              contactName,
              contactEmail,
              contactWhatsapp,
              websiteName,
              projectDescription,
            };

      const res = await fetch(`/api/checkout/${params.session}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setPayError(json.error || "Gagal memproses pembayaran QRIS.");
        return;
      }
      setQrisUrl(json.qrisUrl);
      setStatus("WAITING_PAYMENT");
      await loadSession();
    } catch {
      setPayError("Gagal menghubungi server pembayaran.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-[#0F172A]"
          >
            <CakraLogo className="h-8 w-8" />
            <span>CakraWeb</span>
          </Link>
          <Link
            href={
              data?.checkout.itemType === "WEB_SERVICE"
                ? "/#harga"
                : "/produk-digital"
            }
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#8B1E2B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] px-5 py-10 sm:px-8">
        {loading ? (
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-14 text-center text-sm text-[#475569]">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#8B1E2B]" />
            <p className="mt-3">Memuat sesi checkout...</p>
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl border border-[#F5D0D5] bg-white p-10 text-center">
            <h1 className="font-heading text-xl font-bold text-[#0F172A]">
              Sesi Checkout Tidak Valid
            </h1>
            <p className="mt-2 text-sm text-[#475569]">{error}</p>
            <Link
              href="/produk-digital"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white"
            >
              Kembali ke Produk
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            {/* Left Details */}
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
                <div className="text-xs font-bold tracking-wide text-[#8B1E2B] uppercase">
                  {data.checkout.itemType === "DIGITAL_PRODUCT"
                    ? "Checkout Produk Digital"
                    : "Checkout Jasa Pembuatan Website"}
                </div>

                {data.checkout.itemType === "DIGITAL_PRODUCT" && data.product ? (
                  <div className="mt-4 space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <img
                        src={data.product.imageUrl}
                        alt={data.product.imageAlt}
                        className="h-32 w-full shrink-0 rounded-2xl border border-[#E2E8F0] object-cover sm:w-44"
                      />
                      <div>
                        <span className="rounded-full bg-[#FDF2F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#8B1E2B]">
                          {data.product.category}
                        </span>
                        <h1 className="mt-2 font-heading text-xl font-bold text-[#0F172A]">
                          {data.product.name}
                        </h1>
                        <p className="mt-1.5 text-sm text-[#475569]">
                          {data.product.description || data.product.summary}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFC] p-4">
                      <div className="text-xs font-bold text-[#0F172A]">
                        Termasuk dalam Pembelian (Format {data.product.sourceType})
                      </div>
                      <ul className="mt-2.5 flex flex-wrap gap-3 text-xs text-[#475569]">
                        {data.product.includes.map((inc) => (
                          <li key={inc} className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#8B1E2B]" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Optional Add-ons managed in Admin */}
                    {data.addons.length > 0 && (
                      <div className="space-y-3">
                        <h2 className="font-heading text-base font-bold text-[#0F172A]">
                          Opsi Tambahan (Opsional)
                        </h2>
                        <div className="space-y-2.5">
                          {data.addons.map((addon) => {
                            const checked = selectedAddons.includes(addon.id);
                            return (
                              <label
                                key={addon.id}
                                className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                                  checked
                                    ? "border-[#8B1E2B] bg-[#FDF2F4]/50"
                                    : "border-[#E2E8F0] bg-white hover:border-slate-300"
                                } ${
                                  status === "WAITING_PAYMENT"
                                    ? "opacity-75 cursor-not-allowed"
                                    : ""
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={status === "WAITING_PAYMENT"}
                                    onChange={() => toggleAddon(addon.id)}
                                    className="mt-1 h-4 w-4 accent-[#8B1E2B]"
                                  />
                                  <div>
                                    <div className="text-sm font-bold text-[#0F172A]">
                                      {addon.name}
                                    </div>
                                    {addon.description && (
                                      <p className="mt-0.5 text-xs text-[#475569]">
                                        {addon.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="shrink-0 font-heading text-sm font-bold tabular-nums text-[#8B1E2B]">
                                  +{formatRupiah(addon.priceNumber)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Notice: no redundant name/email fields */}
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#F5D0D5] bg-[#FDF2F4]/70 px-4 py-3 text-xs font-semibold text-[#8B1E2B]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>
                        Source Code akan diberikan lewat panel akun klien.
                      </span>
                    </div>
                  </div>
                ) : data.pricingTier ? (
                  <div className="mt-4 space-y-5">
                    <div>
                      <h1 className="font-heading text-2xl font-bold text-[#0F172A]">
                        Paket {data.pricingTier.name}
                      </h1>
                      <p className="mt-1 text-sm text-[#475569]">
                        {data.pricingTier.target} · {data.pricingTier.periodNote}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A]">
                          Nama Lengkap *
                        </label>
                        <input
                          required
                          disabled={status === "WAITING_PAYMENT"}
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm focus:border-[#8B1E2B] disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A]">
                          Nomor WhatsApp *
                        </label>
                        <input
                          required
                          type="tel"
                          disabled={status === "WAITING_PAYMENT"}
                          value={contactWhatsapp}
                          onChange={(e) => setContactWhatsapp(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm focus:border-[#8B1E2B] disabled:bg-slate-50"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A]">
                          Email *
                        </label>
                        <input
                          required
                          type="email"
                          disabled={status === "WAITING_PAYMENT"}
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm focus:border-[#8B1E2B] disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A]">
                          Nama Website Kamu (bukan domain) *
                        </label>
                        <input
                          required
                          disabled={status === "WAITING_PAYMENT"}
                          value={websiteName}
                          onChange={(e) => setWebsiteName(e.target.value)}
                          placeholder="Contoh: Kopi Nusantara"
                          className="mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] px-3.5 text-sm focus:border-[#8B1E2B] disabled:bg-slate-50"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        Jelaskan Detail Proyek Website Anda *
                      </label>
                      <textarea
                        rows={5}
                        required
                        disabled={status === "WAITING_PAYMENT"}
                        value={projectDescription}
                        onChange={(e) => setProjectDescription(e.target.value)}
                        placeholder="Ceritakan konsep website, fitur yang diinginkan, referensi tampilan, atau warna favorit Anda. Data ini tersimpan dan tetap bisa diedit nanti di menu Proyek Saya."
                        className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] p-3.5 text-sm focus:border-[#8B1E2B] disabled:bg-slate-50"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right Payment Summary (Midtrans QRIS Only) */}
            <aside className="lg:col-span-5">
              <form
                onSubmit={handlePay}
                className="sticky top-8 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                  <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                    Ringkasan Pembayaran
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F4] px-3 py-1 text-xs font-bold text-[#8B1E2B]">
                    <QrCode className="h-3.5 w-3.5" />
                    <span>QRIS Midtrans</span>
                  </span>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between text-[#475569]">
                    <span>
                      {data.checkout.itemType === "WEB_SERVICE"
                        ? data.pricingTier?.checkoutLabel || "Pembayaran Awal"
                        : "Harga Produk"}
                    </span>
                    <span className="font-semibold tabular-nums text-[#0F172A]">
                      {formatRupiah(baseAmount)}
                    </span>
                  </div>
                  {data.addons
                    .filter((a) => selectedAddons.includes(a.id))
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex justify-between text-xs text-[#475569]"
                      >
                        <span className="pr-3">+ {a.name}</span>
                        <span className="shrink-0 tabular-nums text-[#0F172A]">
                          {formatRupiah(a.priceNumber)}
                        </span>
                      </div>
                    ))}
                  <div className="flex justify-between border-t border-[#E2E8F0] pt-3 font-heading text-xl font-bold text-[#8B1E2B]">
                    <span>Total Bayar</span>
                    <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
                  </div>
                </div>

                {!data.midtransReady && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Kunci <strong>MIDTRANS_SERVER_KEY</strong> Production belum
                      diisi di <code>.env.local</code>. Isi kunci Midtrans asli
                      untuk memunculkan QRIS pembayaran live.
                    </span>
                  </div>
                )}

                {payError && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#F5D0D5] bg-[#FDF2F4] p-3.5 text-xs font-medium text-[#8B1E2B]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{payError}</span>
                  </div>
                )}

                {status === "WAITING_PAYMENT" && qrisUrl ? (
                  <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center">
                    <div className="text-xs font-bold text-[#0F172A] uppercase">
                      Scan QRIS untuk Membayar
                    </div>
                    <img
                      src={qrisUrl}
                      alt="Kode QRIS Pembayaran Midtrans"
                      className="mx-auto h-60 w-60 rounded-xl border border-[#E2E8F0] bg-white p-2 object-contain"
                    />
                    <p className="text-xs text-[#475569]">
                      Mendukung GoPay, OVO, DANA, ShopeePay, LinkAja, BCA,
                      Mandiri, BRI, BNI &amp; semua e-wallet berlogo QRIS.
                    </p>
                    <button
                      type="button"
                      onClick={checkStatus}
                      disabled={checking}
                      className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`}
                      />
                      <span>
                        {checking ? "Memeriksa Status..." : "Cek Status Pembayaran"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={paying || !data.midtransReady}
                    className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8B1E2B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6E1420] disabled:opacity-50"
                  >
                    {paying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Membuat QRIS Midtrans...</span>
                      </>
                    ) : (
                      <>
                        <QrCode className="h-4 w-4" />
                        <span>Bayar via QRIS Sekarang</span>
                      </>
                    )}
                  </button>
                )}

                <p className="text-center text-[11px] text-[#475569]">
                  Transaksi diproses aman melalui Midtrans Production QRIS.
                </p>
              </form>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm text-[#475569]">
          Memuat halaman checkout...
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
