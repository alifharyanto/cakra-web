"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Package,
  Paperclip,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";

export interface ProductRefItem {
  kind: "DIGITAL" | "SERVICE" | "ORDER";
  slug?: string;
  title: string;
  category: string;
  priceLabel: string;
  imageUrl?: string | null;
  href: string;
}

interface CatalogResponse {
  purchased: ProductRefItem[];
  products: ProductRefItem[];
  services: ProductRefItem[];
}

export function cleanChatLabel(text: string): string {
  return text.replace(/\s*—\s*/g, " - ");
}

export function PendingProductCard({
  product,
  onRemove,
}: {
  product: ProductRefItem;
  onRemove: () => void;
}) {
  return (
    <div className="relative flex w-full max-w-[290px] items-center gap-2.5 rounded-lg border border-[#EACAD0] bg-[#FBF2F3]/70 p-2 pr-8">
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={cleanChatLabel(product.title)}
          className="h-11 w-11 shrink-0 rounded-md border border-[#E4E4E0] object-cover"
        />
      ) : (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#EACAD0] bg-white text-[#8B1E2B]">
          <Briefcase className="h-4 w-4" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[10px] font-medium text-stone-500">
          {cleanChatLabel(product.category)}
        </div>
        <div className="truncate text-xs font-semibold text-stone-900">
          {cleanChatLabel(product.title)}
        </div>
        <div className="text-[11px] font-semibold tabular-nums text-[#8B1E2B]">
          {product.priceLabel}
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        title="Hapus produk"
        aria-label="Hapus produk"
        className="absolute top-1.5 right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md bg-stone-900 text-white transition-colors hover:bg-stone-700"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export function ChatAttachmentDisplay({
  attachmentUrl,
  attachmentType,
  attachmentName,
  productRef,
  onImageClick,
}: {
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  productRef?: ProductRefItem | null;
  onImageClick: (src: string) => void;
}) {
  if (!productRef && !attachmentUrl) return null;

  return (
    <div className="mb-1.5 flex flex-col gap-1.5">
      {productRef && (
        <Link
          href={productRef.href}
          target={productRef.href.startsWith("/") ? undefined : "_blank"}
          className="flex w-[min(78vw,310px)] items-center gap-3 overflow-hidden rounded-xl border border-[#E4E4E0] bg-white p-2.5 text-left shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300"
        >
          {productRef.imageUrl ? (
            <img
              src={productRef.imageUrl}
              alt={cleanChatLabel(productRef.title)}
              className="h-12 w-12 shrink-0 rounded-lg border border-[#E4E4E0] object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#FBF2F3] text-[#8B1E2B]">
              <Briefcase className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] text-stone-500">
              {cleanChatLabel(productRef.category)}
            </div>
            <div className="line-clamp-1 text-xs font-semibold text-stone-900">
              {cleanChatLabel(productRef.title)}
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tabular-nums text-[#8B1E2B]">
                {productRef.priceLabel}
              </span>
              <ExternalLink className="h-3 w-3 shrink-0 text-stone-400" />
            </div>
          </div>
        </Link>
      )}

      {attachmentUrl && attachmentType === "FILE" && (
        <a
          href={
            attachmentUrl.includes("?")
              ? `${attachmentUrl}&download=1`
              : `${attachmentUrl}?download=1`
          }
          download={attachmentName || "file"}
          className="flex w-[min(76vw,290px)] items-center gap-2.5 rounded-xl border border-[#E4E4E0] bg-white px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors hover:border-stone-300"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FBF2F3] text-[#8B1E2B]">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-stone-900">
              {attachmentName || "File"}
            </div>
            <div className="text-[11px] text-stone-500">Unduh lampiran</div>
          </div>
          <Download className="h-3.5 w-3.5 shrink-0 text-stone-400" />
        </a>
      )}

      {attachmentUrl && attachmentType !== "FILE" && (
        <button
          type="button"
          onClick={() => onImageClick(attachmentUrl)}
          className="block w-fit cursor-pointer overflow-hidden rounded-xl border border-[#E4E4E0] shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
        >
          <img
            src={attachmentUrl}
            alt={attachmentName || "Gambar"}
            className="max-h-56 w-auto object-cover"
          />
        </button>
      )}
    </div>
  );
}

export function ChatPlusMenu({
  targetUserId,
  disabled,
  onPickImage,
  onPickFile,
  onPickProduct,
}: {
  targetUserId?: string;
  disabled?: boolean;
  onPickImage: (file: File) => void;
  onPickFile: (file: File) => void;
  onPickProduct: (product: ProductRefItem) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tab, setTab] = useState<"purchased" | "products" | "services">("products");
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loadingCat, setLoadingCat] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const openProductPicker = async () => {
    setMenuOpen(false);
    setPickerOpen(true);
    setLoadingCat(true);
    try {
      const qs = targetUserId ? `?userId=${encodeURIComponent(targetUserId)}` : "";
      const res = await fetch(`/api/chat/catalog${qs}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as CatalogResponse;
        setCatalog(data);
        if (data.purchased.length > 0) setTab("purchased");
      }
    } finally {
      setLoadingCat(false);
    }
  };

  const activeItems =
    tab === "purchased"
      ? catalog?.purchased ?? []
      : tab === "services"
      ? catalog?.services ?? []
      : catalog?.products ?? [];

  return (
    <>
      <div ref={menuRef} className="relative shrink-0">
        <Button
          variant="outline"
          size="icon"
          disabled={disabled}
          onClick={() => setMenuOpen((v) => !v)}
          title="Lampirkan gambar, file, atau produk"
          aria-label="Lampiran"
        >
          <Plus className={cn("h-4 w-4 transition-transform", menuOpen && "rotate-45")} />
        </Button>

        {menuOpen && (
          <div className="absolute bottom-11 left-0 z-40 w-44 rounded-xl border border-[#E4E4E0] bg-white p-1.5 shadow-lg">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                imgInputRef.current?.click();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950"
            >
              <ImagePlus className="h-3.5 w-3.5 text-stone-500" />
              <span>Gambar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                fileInputRef.current?.click();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950"
            >
              <Paperclip className="h-3.5 w-3.5 text-stone-500" />
              <span>File dokumen</span>
            </button>
            <button
              type="button"
              onClick={openProductPicker}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-stone-500" />
              <span>Produk / jasa</span>
            </button>
          </div>
        )}

        <input
          ref={imgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickImage(f);
            e.target.value = "";
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.zip,.rar,.doc,.docx,.xls,.xlsx,.txt,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-[1px]"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[#E4E4E0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E0] px-4 py-3">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#8B1E2B]" />
                <div>
                  <h2 className="text-sm font-semibold text-stone-950">
                    Pilih produk untuk dilampirkan
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Muncul di atas kotak pesan agar bisa dikirim bareng teks.
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setPickerOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex gap-1 border-b border-[#E4E4E0] bg-[#FAFAF9] px-4 py-2">
              {[
                { id: "purchased", label: "Dibeli" },
                { id: "products", label: "Produk digital" },
                { id: "services", label: "Jasa web" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setTab(item.id as "purchased" | "products" | "services")
                  }
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    tab === item.id
                      ? "border border-[#E4E4E0] bg-white text-stone-950 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                      : "text-stone-500 hover:text-stone-900"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="portal-scroll flex-1 divide-y divide-stone-100 overflow-y-auto">
              {loadingCat ? (
                <p className="p-8 text-center text-xs text-stone-500">
                  Memuat katalog...
                </p>
              ) : activeItems.length === 0 ? (
                <p className="p-8 text-center text-xs text-stone-500">
                  Tidak ada item di tab ini.
                </p>
              ) : (
                activeItems.map((item, idx) => (
                  <div
                    key={`${item.kind}-${item.slug}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAFAF9]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={cleanChatLabel(item.title)}
                          className="h-10 w-10 shrink-0 rounded-lg border border-[#E4E4E0] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FBF2F3] text-[#8B1E2B]">
                          <Briefcase className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-stone-900">
                          {cleanChatLabel(item.title)}
                        </div>
                        <div className="truncate text-[11px] text-stone-500">
                          {cleanChatLabel(item.category)}
                        </div>
                        <div className="text-[11px] font-semibold tabular-nums text-[#8B1E2B]">
                          {item.priceLabel}
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPickerOpen(false);
                        onPickProduct(item);
                      }}
                    >
                      Pilih
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
