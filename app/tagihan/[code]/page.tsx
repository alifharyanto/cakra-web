"use client";

import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, Printer } from "lucide-react";
import { BrandMark } from "@/src/components/BrandMark";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/states";
import {
  ORDER_STATUS_META,
  formatDateTimeID,
  formatRupiah,
} from "@/src/lib/format";
import type { PublicBusinessProfile } from "@/src/lib/business";
import {
  TAGIHAN_PAYMENT_GROUPS,
  TAGIHAN_PAYMENT_METHODS,
  calculateTagihanFee,
  getTagihanPaymentMethod,
  type TagihanPaymentData,
  type TagihanPaymentMethodId,
} from "@/src/lib/tagihan-payments";

interface PublicTagihan {
  code: string;
  invoiceNumber: string;
  recipientName: string | null;
  recipientEmail: string | null;
  details: string;
  amount: number;
  status: string;
  midtransOrderId: string | null;
  qrisUrl: string | null;
  paymentData: TagihanPaymentData | null;
  paidAt: string | null;
  createdAt: string;
}

function CopyCodeRow({
  label,
  value,
  copiedKey,
  copyKey,
  onCopy,
}: {
  label: string;
  value: string;
  copiedKey: string | null;
  copyKey: string;
  onCopy: (text: string, key: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="text-[12px] text-[var(--ink-secondary)]">{label}</p>
        <p className="mt-0.5 break-all font-heading text-[20px] font-semibold tracking-wide tabular-nums text-[var(--ink)] select-all">
          {value}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onCopy(value, copyKey)}
      >
        {copiedKey === copyKey ? (
          <>
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tersalin</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Salin</span>
          </>
        )}
      </Button>
    </div>
  );
}

function TagihanContent() {
  const params = useParams<{ code: string }>();
  const code = params?.code;

  const [invoice, setInvoice] = useState<PublicTagihan | null>(null);
  const [biz, setBiz] = useState<PublicBusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedMethod, setSelectedMethod] =
    useState<TagihanPaymentMethodId>("qris");
  const [changingMethod, setChangingMethod] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError(null);
    try {
      const [invRes, bizRes] = await Promise.all([
        fetch(`/api/tagihan/${encodeURIComponent(code)}`, { cache: "no-store" }),
        fetch("/api/business", { cache: "no-store" }),
      ]);
      const invData = await invRes.json();
      if (!invRes.ok) {
        setError(invData.error || "Tagihan tidak ditemukan.");
        return;
      }
      const loaded: PublicTagihan = invData.invoice;
      setInvoice(loaded);
      if (loaded.paymentData?.method) {
        setSelectedMethod(loaded.paymentData.method);
      }
      const bizData = await bizRes.json();
      if (bizData.business) setBiz(bizData.business);
    } catch {
      setError("Koneksi bermasalah. Tagihan belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-polling status Midtrans setiap 4 detik selama menunggu pembayaran
  useEffect(() => {
    if (!code || !invoice) return;
    if (invoice.status === "PAID" || !invoice.midtransOrderId) return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/tagihan/${encodeURIComponent(code)}/status`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === "PAID") {
          setInvoice((prev) =>
            prev
              ? {
                  ...prev,
                  status: "PAID",
                  paidAt: data.paidAt || new Date().toISOString(),
                }
              : prev
          );
          setChangingMethod(false);
        } else if (data.status === "EXPIRED" || data.status === "CANCELLED") {
          setInvoice((prev) => (prev ? { ...prev, status: data.status } : prev));
        }
      } catch {
        // Abaikan gangguan jaringan sementara saat polling
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [code, invoice]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback: biarkan teks tetap bisa disalin manual (select-all)
    }
  };

  const handlePay = async () => {
    if (!code) return;
    setPayError(null);
    setPaying(true);
    try {
      const res = await fetch(`/api/tagihan/${encodeURIComponent(code)}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: selectedMethod,
          forceNew: changingMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || "Gagal membuat kode pembayaran.");
        return;
      }
      setInvoice((prev) =>
        prev
          ? {
              ...prev,
              status: data.status || "PENDING",
              midtransOrderId: data.midtransOrderId || prev.midtransOrderId,
              qrisUrl: data.qrisUrl ?? prev.qrisUrl,
              paymentData: data.paymentData ?? prev.paymentData,
            }
          : prev
      );
      setChangingMethod(false);
    } catch {
      setPayError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] px-4 py-10">
        <div className="mx-auto max-w-2xl space-y-4 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-8">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4">
        <div className="w-full max-w-md space-y-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-8">
          <h1 className="font-heading text-[22px] font-semibold text-[var(--ink)]">
            Tagihan tidak ditemukan
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            {error || "Periksa kembali tautan yang Anda terima."}
          </p>
        </div>
      </div>
    );
  }

  const isPaid = invoice.status === "PAID";
  const statusMeta =
    ORDER_STATUS_META[invoice.status] ?? ORDER_STATUS_META.PENDING;

  const activePayment = invoice.paymentData;
  const hasActiveInstruction =
    !isPaid &&
    !changingMethod &&
    invoice.status === "PENDING" &&
    Boolean(
      activePayment &&
        (activePayment.qrisUrl ||
          activePayment.vaNumber ||
          activePayment.billKey ||
          activePayment.paymentCode ||
          activePayment.deeplinkUrl)
    );

  const previewCalc = calculateTagihanFee(invoice.amount, selectedMethod);
  const selectedMeta = getTagihanPaymentMethod(selectedMethod);
  const activeMeta = getTagihanPaymentMethod(activePayment?.method);

  const displayedFee = isPaid
    ? activePayment?.fee ?? 0
    : hasActiveInstruction
    ? activePayment?.fee ?? 0
    : previewCalc.fee;
  const displayedTotal = invoice.amount + displayedFee;
  const displayedMethodLabel = isPaid
    ? activeMeta?.label ?? null
    : hasActiveInstruction
    ? activeMeta?.label ?? null
    : selectedMeta?.label ?? null;

  return (
    <div className="min-h-dvh bg-[var(--bg)] px-4 py-8 sm:py-12 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl space-y-6">
        <article className="space-y-6 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 print:rounded-none print:border-0 print:p-0">
          {/* Kop invoice */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-6">
            <div className="space-y-2">
              <BrandMark
                logoUrl={biz?.logoUrl}
                businessName={biz?.businessName || "CakraWeb"}
                variant="invoice"
              />
              <div className="space-y-0.5 text-[12px] text-[var(--ink-secondary)]">
                <p className="font-semibold text-[var(--ink)]">
                  {biz?.legalName || biz?.businessName || "CakraWeb"}
                </p>
                {biz?.address && <p>{biz.address}</p>}
                <p>
                  {biz?.email || "halo@cakraweb.id"}
                  {biz?.phone ? ` / ${biz.phone}` : ""}
                </p>
              </div>
            </div>
            <div className="space-y-1.5 text-left sm:text-right">
              <p className="text-[12px] text-[var(--ink-secondary)]">
                {isPaid ? "Faktur lunas" : "Tagihan pembayaran"}
              </p>
              <p className="font-heading text-[18px] font-semibold tabular-nums text-[var(--ink)]">
                {invoice.invoiceNumber}
              </p>
              <Badge
                variant={
                  isPaid
                    ? "success"
                    : invoice.status === "PENDING"
                    ? "warning"
                    : "destructive"
                }
              >
                {statusMeta.label}
              </Badge>
            </div>
          </div>

          {/* Banner sukses saat lunas */}
          {isPaid && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] bg-[var(--ink)] p-5 text-white">
              <div className="space-y-1">
                <p className="flex items-center gap-2 text-[16px] font-semibold">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Pembayaran diterima</span>
                </p>
                <p className="text-[13px] text-zinc-300">
                  {invoice.paidAt
                    ? `Dibayar pada ${formatDateTimeID(invoice.paidAt)}.`
                    : "Terima kasih, tagihan Anda sudah lunas."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] bg-white px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-zinc-200 print:hidden"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak PDF</span>
              </button>
            </div>
          )}

          {/* Informasi tagihan */}
          <div className="space-y-4 border-b border-[var(--border)] pb-6 text-[14px]">
            {invoice.recipientName && (
              <div>
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Ditagihkan kepada
                </p>
                <p className="mt-0.5 font-semibold text-[var(--ink)]">
                  {invoice.recipientName}
                </p>
                {invoice.recipientEmail && (
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    {invoice.recipientEmail}
                  </p>
                )}
              </div>
            )}

            <div>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                Detail tagihan
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[var(--ink)]">
                {invoice.details}
              </p>
            </div>

            {/* Rincian nominal + biaya Midtrans & PPN */}
            <div className="space-y-2 border-t border-[var(--border)] pt-4 text-[14px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[var(--ink-secondary)]">
                  Subtotal tagihan
                </span>
                <span className="tabular-nums text-[var(--ink)]">
                  {formatRupiah(invoice.amount)}
                </span>
              </div>
              {(displayedFee > 0 || !isPaid) && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[var(--ink-secondary)]">
                    Biaya layanan &amp; PPN
                    {displayedMethodLabel ? ` (${displayedMethodLabel})` : ""}
                  </span>
                  <span className="tabular-nums text-[var(--ink)]">
                    {formatRupiah(displayedFee)}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-[var(--border)] pt-3">
                <span className="text-[14px] font-medium text-[var(--ink)]">
                  Total pembayaran
                </span>
                <span className="font-heading text-[28px] font-semibold tabular-nums text-[var(--ink)]">
                  {formatRupiah(displayedTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Area pembayaran multi-metode (hanya tampil saat belum lunas) */}
          {!isPaid && (
            <div className="space-y-4 print:hidden">
              {payError && (
                <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                  {payError}
                </p>
              )}

              {hasActiveInstruction && activePayment ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {activeMeta && (
                        <div className="flex h-9 w-16 items-center justify-center rounded-[8px] border border-[var(--border)] bg-white p-1.5">
                          <img
                            src={activeMeta.logo}
                            alt={activeMeta.label}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}
                      <div>
                        <p className="text-[14px] font-semibold text-[var(--ink)]">
                          {activeMeta?.label || "Instruksi pembayaran"}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)]">
                          Selesaikan pembayaran sebesar{" "}
                          <span className="font-semibold text-[var(--ink)]">
                            {formatRupiah(displayedTotal)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPayError(null);
                        setChangingMethod(true);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[var(--brand)] hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ganti metode</span>
                    </button>
                  </div>

                  <div className="space-y-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] p-5">
                    {/* QRIS & GoPay */}
                    {(activePayment.method === "qris" ||
                      activePayment.method === "gopay") && (
                      <div className="flex flex-col items-center gap-4 text-center">
                        {activePayment.qrisUrl && (
                          <img
                            src={activePayment.qrisUrl}
                            alt={`Kode QR ${activeMeta?.label || "Midtrans"}`}
                            className="h-60 w-60 rounded-[10px] border border-[var(--border)] bg-white p-2 object-contain"
                          />
                        )}
                        {activePayment.method === "gopay" &&
                          activePayment.deeplinkUrl && (
                            <Button asChild size="lg" className="w-full max-w-xs">
                              <a
                                href={activePayment.deeplinkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <span>Buka aplikasi GoPay</span>
                                <ExternalLink
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </a>
                            </Button>
                          )}
                        <p className="text-[13px] text-[var(--ink-secondary)]">
                          {activePayment.method === "qris"
                            ? "Scan kode QR dari GoPay, OVO, DANA, ShopeePay, atau aplikasi m-banking."
                            : "Scan QR atau klik tombol di atas untuk membayar lewat aplikasi GoPay."}
                        </p>
                      </div>
                    )}

                    {/* Virtual Account BCA / BNI / BRI / Permata */}
                    {activePayment.vaNumber && (
                      <div className="space-y-3">
                        <CopyCodeRow
                          label={`Nomor ${activeMeta?.label || "Virtual Account"}`}
                          value={activePayment.vaNumber}
                          copiedKey={copiedKey}
                          copyKey="va"
                          onCopy={handleCopy}
                        />
                        <p className="text-[13px] text-[var(--ink-secondary)]">
                          Buka aplikasi m-banking atau ATM, pilih menu transfer
                          Virtual Account, lalu masukkan nomor di atas.
                        </p>
                      </div>
                    )}

                    {/* Mandiri Bill Payment */}
                    {activePayment.billerCode && activePayment.billKey && (
                      <div className="space-y-3">
                        <CopyCodeRow
                          label="Kode perusahaan (Biller Code)"
                          value={activePayment.billerCode}
                          copiedKey={copiedKey}
                          copyKey="biller"
                          onCopy={handleCopy}
                        />
                        <CopyCodeRow
                          label="Kode pembayaran (Bill Key)"
                          value={activePayment.billKey}
                          copiedKey={copiedKey}
                          copyKey="billkey"
                          onCopy={handleCopy}
                        />
                        <p className="text-[13px] text-[var(--ink-secondary)]">
                          Buka Livin&apos; by Mandiri, pilih menu Bayar lalu
                          Multi Payment, masukkan kode perusahaan dan kode
                          pembayaran di atas.
                        </p>
                      </div>
                    )}

                    {/* Alfamart / Indomaret */}
                    {activePayment.paymentCode && (
                      <div className="space-y-3">
                        <CopyCodeRow
                          label={`Kode pembayaran ${activeMeta?.label || "Minimarket"}`}
                          value={activePayment.paymentCode}
                          copiedKey={copiedKey}
                          copyKey="store"
                          onCopy={handleCopy}
                        />
                        <p className="text-[13px] text-[var(--ink-secondary)]">
                          Tunjukkan kode pembayaran ini kepada kasir{" "}
                          {activeMeta?.label || "minimarket"} dan sebutkan
                          pembayaran tagihan Midtrans / CakraWeb.
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[12px] text-[var(--ink-secondary)]">
                      <span>
                        Status diperbarui otomatis setelah pembayaran diterima.
                      </span>
                      {activePayment.expiryTime && (
                        <span className="tabular-nums">
                          Berlaku s/d {activePayment.expiryTime}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-[var(--ink)]">
                      Pilih metode pembayaran
                    </p>
                    <p className="text-[13px] text-[var(--ink-secondary)]">
                      Biaya layanan Midtrans dan PPN dihitung otomatis sesuai
                      metode yang Anda pilih.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {TAGIHAN_PAYMENT_GROUPS.map((group) => {
                      const items = TAGIHAN_PAYMENT_METHODS.filter(
                        (m) => m.group === group.id
                      );
                      return (
                        <div key={group.id} className="space-y-2">
                          <p className="text-[12px] font-medium text-[var(--ink-secondary)]">
                            {group.title}
                          </p>
                          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-[12px] border border-[var(--border)] bg-white">
                            {items.map((method) => {
                              const checked = selectedMethod === method.id;
                              const calc = calculateTagihanFee(
                                invoice.amount,
                                method.id
                              );
                              return (
                                <button
                                  key={method.id}
                                  type="button"
                                  onClick={() => setSelectedMethod(method.id)}
                                  aria-pressed={checked}
                                  className={`flex w-full cursor-pointer items-center gap-3.5 px-4 py-3 text-left transition-colors duration-150 ${
                                    checked
                                      ? "bg-[var(--surface-subtle)]"
                                      : "bg-white hover:bg-[var(--surface-subtle)]"
                                  }`}
                                >
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                      checked
                                        ? "border-[var(--ink)] bg-[var(--ink)]"
                                        : "border-zinc-300 bg-white"
                                    }`}
                                    aria-hidden="true"
                                  >
                                    {checked && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                    )}
                                  </span>

                                  <div className="flex h-9 w-16 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] bg-white p-1.5">
                                    <img
                                      src={method.logo}
                                      alt={method.label}
                                      className="h-full w-full object-contain"
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <p className="text-[14px] font-medium text-[var(--ink)]">
                                      {method.label}
                                    </p>
                                    <p className="truncate text-[12px] text-[var(--ink-secondary)]">
                                      {method.description}
                                    </p>
                                  </div>

                                  <div className="shrink-0 text-right">
                                    <p className="text-[13px] font-medium tabular-nums text-[var(--ink)]">
                                      +{formatRupiah(calc.fee)}
                                    </p>
                                    <p className="text-[11px] text-[var(--ink-secondary)]">
                                      {method.feeType === "percent"
                                        ? method.feeLabel
                                        : "inc. PPN 11%"}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {changingMethod && (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => setChangingMethod(false)}
                      >
                        Batal
                      </Button>
                    )}
                    <Button
                      size="lg"
                      className="flex-1"
                      loading={paying}
                      onClick={handlePay}
                    >
                      Bayar sekarang ({formatRupiah(previewCalc.totalAmount)})
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer metadata */}
          <div className="flex flex-wrap justify-between gap-2 text-[12px] text-[var(--ink-secondary)]">
            <span>Terbit: {formatDateTimeID(invoice.createdAt)}</span>
            {invoice.midtransOrderId && (
              <span className="tabular-nums">Ref: {invoice.midtransOrderId}</span>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}

export default function PublicTagihanPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[14px] text-[var(--ink-secondary)]">
          Memuat tagihan...
        </div>
      }
    >
      <TagihanContent />
    </Suspense>
  );
}
