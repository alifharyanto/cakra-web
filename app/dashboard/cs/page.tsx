"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  FileText,
  Headset,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  ChatAttachmentDisplay,
  ChatPlusMenu,
  PendingProductCard,
  cleanChatLabel,
  type ProductRefItem,
} from "@/src/components/ChatAttachmentPicker";
import { ImageLightbox } from "@/src/components/ImageLightbox";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { formatDateTimeID, formatHistoryDate } from "@/src/lib/format";
import { cn } from "@/src/lib/utils";

interface TicketMsg {
  id: string;
  senderRole: string;
  senderName: string;
  message: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  productRef?: ProductRefItem | null;
  createdAt: string;
}

interface TicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  unreadForUser: number;
  createdAt: string;
  expiresAt: string;
  isExpired: boolean;
}

interface PendingAttachment {
  url: string;
  type: "IMAGE" | "FILE";
  name: string;
}

export default function ClientTicketCsPage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState(false);
  const [messages, setMessages] = useState<TicketMsg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<PendingAttachment | null>(null);
  const [pendingProduct, setPendingProduct] = useState<ProductRefItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TicketRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const prevTicketIdRef = useRef<string | null>(null);

  const loadTickets = useCallback(async () => {
    const res = await fetch("/api/tickets", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const list: TicketRow[] = data.tickets || [];
    setTickets(list);
    setActiveId((prev) => {
      if (draftMode) return null;
      if (prev && list.some((t) => t.id === prev)) return prev;
      return list.find((t) => !t.isExpired)?.id ?? list[0]?.id ?? null;
    });
  }, [draftMode]);

  const loadDetail = useCallback(async (id: string, markRead = false) => {
    const res = await fetch(
      `/api/tickets/${id}${markRead ? "?markRead=true" : ""}`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const data = await res.json();
    setMessages(data.ticket?.messages || []);
  }, []);

  useEffect(() => {
    loadTickets();
    const t = setInterval(loadTickets, 7000);
    return () => clearInterval(t);
  }, [loadTickets]);

  useEffect(() => {
    if (!activeId || draftMode) return;
    loadDetail(activeId, true);
    const t = setInterval(() => loadDetail(activeId, true), 5000);
    return () => clearInterval(t);
  }, [activeId, draftMode, loadDetail]);

  // Scroll only the message pane, never hijack the outer page scroll
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const switchedTicket = prevTicketIdRef.current !== activeId;
    const addedMessage = messages.length > prevMsgCountRef.current;
    if (switchedTicket) {
      el.scrollTop = el.scrollHeight;
    } else if (addedMessage) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    prevTicketIdRef.current = activeId;
    prevMsgCountRef.current = messages.length;
  }, [activeId, messages.length]);

  const activeTicket = draftMode
    ? null
    : tickets.find((t) => t.id === activeId) ?? null;

  const hasActiveTicket = tickets.some((t) => !t.isExpired);

  const showChatInput =
    (draftMode && !hasActiveTicket) ||
    Boolean(activeTicket && !activeTicket.isExpired);

  const handleUpload = async (file: File, kind: "IMAGE" | "FILE") => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", kind === "FILE" ? "cs_file" : "cs");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengunggah file.");
        return;
      }
      setPending({
        url: data.url,
        type: data.kind === "IMAGE" ? "IMAGE" : "FILE",
        name: data.filename || file.name,
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePickProduct = (product: ProductRefItem) => {
    setPendingProduct(product);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !pending && !pendingProduct) return;

    const payload = {
      message: input.trim(),
      attachmentUrl: pending?.url ?? null,
      attachmentType: pending?.type ?? (pendingProduct ? "PRODUCT" : null),
      attachmentName: pending?.name ?? null,
      productRef: pendingProduct ?? null,
    };

    setError(null);
    setSending(true);
    try {
      if (draftMode || !activeTicket) {
        const res = await fetch("/api/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Gagal membuat tiket.");
          return;
        }
        setDraftMode(false);
        setInput("");
        setPending(null);
        setPendingProduct(null);
        if (inputRef.current) inputRef.current.style.height = "auto";
        await loadTickets();
        setActiveId(data.ticket.id);
        setMessages(data.ticket.messages || []);
        return;
      }

      const res = await fetch(`/api/tickets/${activeTicket.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengirim pesan.");
        await loadTickets();
        return;
      }
      setInput("");
      setPending(null);
      setPendingProduct(null);
      if (inputRef.current) inputRef.current.style.height = "auto";
      await loadDetail(activeTicket.id, true);
      await loadTickets();
    } finally {
      setSending(false);
    }
  };

  const handleDeleteTicket = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tickets/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (activeId === deleteTarget.id) {
          setActiveId(null);
          setMessages([]);
        }
        setDeleteTarget(null);
        await loadTickets();
      }
    } finally {
      setDeleting(false);
    }
  };

  const openNewTicket = () => {
    setDraftMode(true);
    setActiveId(null);
    setMessages([]);
    setInput("");
    setPending(null);
    setPendingProduct(null);
    setError(null);
  };

  const canSend =
    !sending && !uploading && Boolean(input.trim() || pending || pendingProduct);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-stone-950">
            CS langsung
          </h1>
          <p className="text-sm text-stone-600">
            Riwayat percakapan Anda dengan tim CakraWeb.
          </p>
        </div>
        {!hasActiveTicket && !draftMode && (
          <Button onClick={openNewTicket}>
            <MessageSquarePlus className="h-4 w-4" />
            <span>Tiket baru</span>
          </Button>
        )}
      </div>

      {error && (
        <div className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Split Inbox locked strictly to remaining viewport height */}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[180px_minmax(0,1fr)] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
        {/* Left Ticket History */}
        <aside className="flex min-h-0 flex-col overflow-hidden border-b border-[var(--border)] lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-[12px] font-medium text-[var(--ink-secondary)]">
            Riwayat percakapan ({tickets.length})
          </div>
          <div className="portal-scroll min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto">
            {tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-400">
                Belum ada sesi percakapan.
              </div>
            ) : (
              tickets.map((t) => {
                const selected = !draftMode && t.id === activeId;
                return (
                  <div
                    key={t.id}
                    className={cn(
                      "group relative flex items-start justify-between gap-2 px-4 py-3 transition-colors",
                      selected ? "bg-[#FBF2F3]/75" : "hover:bg-[#FAFAF9]"
                    )}
                  >
                    {selected && (
                      <span className="absolute top-0 bottom-0 left-0 w-[3px] bg-[#8B1E2B]" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDraftMode(false);
                        setActiveId(t.id);
                        setPending(null);
                        setPendingProduct(null);
                        setError(null);
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-stone-500">
                          {formatHistoryDate(t.createdAt)}
                        </span>
                        <Badge variant={t.isExpired ? "secondary" : "success"}>
                          {t.isExpired ? "Berakhir" : "Aktif"}
                        </Badge>
                        {t.unreadForUser > 0 && (
                          <span className="rounded-[6px] bg-[var(--brand)] px-1.5 text-[10px] font-semibold leading-4 text-white">
                            {t.unreadForUser}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[13px] font-medium text-stone-900">
                        {cleanChatLabel(t.subject)}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {t.ticketNumber}
                      </div>
                    </button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Hapus sesi"
                      aria-label={`Hapus ${t.ticketNumber}`}
                      onClick={() => setDeleteTarget(t)}
                      className="shrink-0 text-stone-400 opacity-100 transition-opacity hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Conversation */}
        <section className="flex min-h-0 flex-col overflow-hidden bg-[var(--surface-subtle)] lg:col-span-8">
          {!activeTicket && !draftMode ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E4E0] bg-white text-stone-500">
                <Headset className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-stone-900">
                Belum ada sesi dipilih
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Pilih riwayat di kiri atau mulai tiket baru.
              </p>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E4E4E0] bg-white px-4 py-3">
                {activeTicket ? (
                  <>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-stone-950">
                        {cleanChatLabel(activeTicket.subject)}
                      </h2>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-stone-500">
                        <span>{activeTicket.ticketNumber}</span>
                        <span>/</span>
                        <span>{formatHistoryDate(activeTicket.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={activeTicket.isExpired ? "secondary" : "success"}>
                        {activeTicket.isExpired
                          ? "Sesi berakhir"
                          : "Sedang berlangsung"}
                      </Badge>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        title="Hapus sesi"
                        onClick={() => setDeleteTarget(activeTicket)}
                        className="text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <div>
                    <div className="text-sm font-semibold text-stone-950">
                      Tiket baru
                    </div>
                    <div className="text-xs text-stone-500">
                      ID tiket dibuat otomatis saat pesan pertama terkirim.
                    </div>
                  </div>
                )}
              </div>

              <div
                ref={chatScrollRef}
                className="portal-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5"
              >
                {activeTicket ? (
                  messages.map((m) => {
                    const isClient = m.senderRole === "USER";
                    const isBot = m.senderRole === "BOT";
                    const isPlaceholder =
                      m.message === "(Mengirim gambar)" ||
                      m.message === "(Mengirim file)" ||
                      m.message === "(Menanyakan produk)";

                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "flex flex-col",
                          isClient ? "items-end" : "items-start"
                        )}
                      >
                        <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-stone-400">
                          {isBot && <Bot className="h-3 w-3 text-[#8B1E2B]" />}
                          <span className="font-medium text-stone-500">
                            {cleanChatLabel(m.senderName)}
                          </span>
                          <span>{formatDateTimeID(m.createdAt)}</span>
                        </div>
                        <ChatAttachmentDisplay
                          attachmentUrl={m.attachmentUrl}
                          attachmentType={m.attachmentType}
                          attachmentName={m.attachmentName}
                          productRef={m.productRef}
                          onImageClick={setLightboxSrc}
                        />
                        {m.message && !isPlaceholder && (
                          <div
                            className={cn(
                              "max-w-[82%] rounded-[10px] px-3.5 py-2.5 text-[13px] leading-relaxed",
                              isClient
                                ? "bg-[var(--ink)] text-white"
                                : isBot
                                ? "border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words">
                              {m.message}
                            </p>
                          </div>
                        )}
                        {isBot && (
                          <span className="mt-1 text-[11px] text-stone-400">
                            Pesan ini dikirim otomatis
                          </span>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-center text-xs text-stone-400">
                    Tulis pesan di bawah, atau tekan tombol + untuk melampirkan gambar, file, atau produk sebelum mengirim.
                  </div>
                )}
              </div>

              {showChatInput ? (
                <form
                  onSubmit={handleSend}
                  className="shrink-0 space-y-2.5 border-t border-[#E4E4E0] bg-white p-3"
                >
                  {(pending || pendingProduct) && (
                    <div className="flex flex-wrap items-start gap-2">
                      {pendingProduct && (
                        <PendingProductCard
                          product={pendingProduct}
                          onRemove={() => setPendingProduct(null)}
                        />
                      )}
                      {pending && (
                        <div className="relative inline-flex items-center gap-2 rounded-lg border border-[#E4E4E0] bg-[#FAFAF9] p-1.5 pr-8">
                          {pending.type === "IMAGE" ? (
                            <img
                              src={pending.url}
                              alt="Preview"
                              onClick={() => setLightboxSrc(pending.url)}
                              className="h-11 w-11 cursor-pointer rounded-md object-cover"
                            />
                          ) : (
                            <>
                              <FileText className="h-4 w-4 text-[#8B1E2B]" />
                              <span className="max-w-[180px] truncate text-xs font-medium text-stone-800">
                                {pending.name}
                              </span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setPending(null)}
                            aria-label="Hapus lampiran"
                            className="absolute top-1.5 right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md bg-stone-900 text-white hover:bg-stone-700"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <ChatPlusMenu
                      disabled={sending || uploading}
                      onPickImage={(f) => handleUpload(f, "IMAGE")}
                      onPickFile={(f) => handleUpload(f, "FILE")}
                      onPickProduct={handlePickProduct}
                    />
                    <Textarea
                      ref={inputRef}
                      rows={1}
                      value={input}
                      onChange={(e) => {
                        setInput(e.target.value);
                        e.currentTarget.style.height = "auto";
                        e.currentTarget.style.height = `${Math.min(
                          e.currentTarget.scrollHeight,
                          116
                        )}px`;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder={
                        pendingProduct
                          ? "Tulis pertanyaan tentang produk ini..."
                          : "Tulis pesan..."
                      }
                      className="portal-scroll max-h-[116px] min-h-[36px] flex-1 resize-none overflow-y-auto"
                    />
                    <Button
                      type="submit"
                      disabled={!canSend}
                      className="h-9 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{uploading ? "Unggah..." : "Kirim"}</span>
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="shrink-0 border-t border-[#E4E4E0] bg-white px-4 py-3 text-center text-xs text-stone-500">
                  Sesi telah berakhir
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-[#E4E4E0] bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-stone-950">
              Hapus sesi {deleteTarget.ticketNumber}?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
              Semua pesan dan lampiran di sesi ini akan dihapus permanen.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={handleDeleteTicket}
              >
                {deleting ? "Menghapus..." : "Hapus"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
