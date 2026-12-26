"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Calendar, FileText, Plus, Send, Tag, X } from "lucide-react";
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
import { Input } from "@/src/components/ui/input";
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

interface AdminTicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  unreadForAdmin: number;
  createdAt: string;
  expiresAt: string;
  isExpired: boolean;
  user: {
    id: string;
    clientCode: string | null;
    name: string;
    email: string;
    phone: string | null;
    adminTag: string | null;
  };
}

interface PendingAttachment {
  url: string;
  type: "IMAGE" | "FILE";
  name: string;
}

export default function AdminTicketCsPage() {
  const [tickets, setTickets] = useState<AdminTicketRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TicketMsg[]>([]);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState<PendingAttachment | null>(null);
  const [pendingProduct, setPendingProduct] = useState<ProductRefItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [tagSaved, setTagSaved] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "ended">("all");
  const [rangeFilter, setRangeFilter] = useState<"all" | "today" | "7d" | "30d" | "custom">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const replyRef = useRef<HTMLTextAreaElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const prevTicketIdRef = useRef<string | null>(null);

  const [shortcuts, setShortcuts] = useState<
    Array<{ id: string; label: string; text: string }>
  >([]);
  const [addingShortcut, setAddingShortcut] = useState(false);
  const [newShortcutLabel, setNewShortcutLabel] = useState("");
  const [newShortcutText, setNewShortcutText] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("cakra_admin_cs_shortcuts");
      if (raw) setShortcuts(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  const persistShortcuts = (
    next: Array<{ id: string; label: string; text: string }>
  ) => {
    setShortcuts(next);
    try {
      localStorage.setItem("cakra_admin_cs_shortcuts", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addShortcut = () => {
    const label = newShortcutLabel.trim();
    const text = newShortcutText.trim();
    if (!label || !text) return;
    persistShortcuts([...shortcuts, { id: String(Date.now()), label, text }]);
    setNewShortcutLabel("");
    setNewShortcutText("");
    setAddingShortcut(false);
  };

  const removeShortcut = (id: string) => {
    persistShortcuts(shortcuts.filter((s) => s.id !== id));
  };

  const loadTickets = useCallback(async () => {
    const qs = new URLSearchParams({ scope: "admin", status: statusFilter });
    if (rangeFilter !== "custom") {
      qs.set("range", rangeFilter);
    } else {
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
    }
    const res = await fetch(`/api/tickets?${qs.toString()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const list: AdminTicketRow[] = data.tickets || [];
    setTickets(list);
    setActiveId((prev) =>
      prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? null
    );
  }, [statusFilter, rangeFilter, fromDate, toDate]);

  const loadDetail = useCallback(async (id: string, markRead = false) => {
    const res = await fetch(
      `/api/tickets/${id}${markRead ? "?markRead=true" : ""}`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const data = await res.json();
    setMessages(data.ticket?.messages || []);
    setTagDraft(data.ticket?.user?.adminTag || "");
  }, []);

  useEffect(() => {
    loadTickets();
    const t = setInterval(loadTickets, 7000);
    return () => clearInterval(t);
  }, [loadTickets]);

  useEffect(() => {
    if (!activeId) return;
    loadDetail(activeId, true);
    const t = setInterval(() => loadDetail(activeId, true), 4500);
    return () => clearInterval(t);
  }, [activeId, loadDetail]);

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

  const visibleTickets = tickets.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.user.name.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.ticketNumber.toLowerCase().includes(q) ||
      (t.user.clientCode || "").toLowerCase().includes(q)
    );
  });

  const activeTicket = tickets.find((t) => t.id === activeId) ?? null;

  const handleUpload = async (file: File, kind: "IMAGE" | "FILE") => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", kind === "FILE" ? "cs_file" : "cs");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok) {
        setPending({
          url: data.url,
          type: data.kind === "IMAGE" ? "IMAGE" : "FILE",
          name: data.filename || file.name,
        });
      }
    } finally {
      setUploading(false);
    }
  };

  const sendPayload = async (payload: {
    message?: string;
    attachmentUrl?: string | null;
    attachmentType?: "IMAGE" | "FILE" | "PRODUCT" | null;
    attachmentName?: string | null;
    productRef?: ProductRefItem | null;
  }) => {
    if (!activeId) return false;
    setSending(true);
    try {
      const res = await fetch(`/api/tickets/${activeId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await loadDetail(activeId, true);
        await loadTickets();
        return true;
      }
      return false;
    } finally {
      setSending(false);
    }
  };

  const applyShortcut = async (text: string) => {
    if (!activeId || sending || !text.trim()) return;
    await sendPayload({ message: text.trim() });
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() && !pending && !pendingProduct) return;
    const ok = await sendPayload({
      message: reply.trim(),
      attachmentUrl: pending?.url ?? null,
      attachmentType: pending?.type ?? (pendingProduct ? "PRODUCT" : null),
      attachmentName: pending?.name ?? null,
      productRef: pendingProduct ?? null,
    });
    if (ok) {
      setReply("");
      setPending(null);
      setPendingProduct(null);
      if (replyRef.current) replyRef.current.style.height = "auto";
    }
  };

  const handlePickProduct = (product: ProductRefItem) => {
    setPendingProduct(product);
    requestAnimationFrame(() => replyRef.current?.focus());
  };

  const saveTag = async () => {
    if (!activeId) return;
    const res = await fetch(`/api/tickets/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminTag: tagDraft.trim() || null }),
    });
    if (res.ok) {
      setTagSaved(true);
      setTimeout(() => setTagSaved(false), 1800);
      await loadTickets();
    }
  };

  const changeStatus = async (status: string) => {
    if (!activeId) return;
    await fetch(`/api/tickets/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadTickets();
    await loadDetail(activeId, false);
  };

  const canSend =
    !sending && !uploading && Boolean(reply.trim() || pending || pendingProduct);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Header + Filter Bar */}
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-stone-950">
            Inbox CS
          </h1>
          <p className="text-xs text-stone-500">
            Kelola tiket masuk berdasarkan status sesi dan rentang tanggal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari klien / tiket..."
            className="h-9 w-44 text-[13px]"
          />
          <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {[
              { id: "all", label: "Semua" },
              { id: "active", label: "Berlangsung" },
              { id: "ended", label: "Berakhir" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setStatusFilter(tab.id as "all" | "active" | "ended")
                }
                className={cn(
                  "cursor-pointer rounded-[8px] px-2.5 py-1 text-[12px] font-medium transition-colors",
                  statusFilter === tab.id
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2.5">
            <Calendar className="h-3.5 w-3.5 text-stone-400" />
            <select
              value={rangeFilter}
              onChange={(e) =>
                setRangeFilter(
                  e.target.value as "all" | "today" | "7d" | "30d" | "custom"
                )
              }
              className="h-8 bg-transparent text-xs font-medium text-stone-700 focus:outline-none"
            >
              <option value="all">Semua waktu</option>
              <option value="today">Hari ini</option>
              <option value="7d">7 hari terakhir</option>
              <option value="30d">30 hari terakhir</option>
              <option value="custom">Rentang tanggal</option>
            </select>
          </div>

          {rangeFilter === "custom" && (
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-xs text-stone-400">s/d</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Split SaaS Inbox locked to remaining viewport height */}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[190px_minmax(0,1fr)] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
        {/* Left List */}
        <aside className="flex min-h-0 flex-col overflow-hidden border-b border-[var(--border)] lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-[12px] font-medium text-[var(--ink-secondary)]">
            {visibleTickets.length} percakapan
          </div>
          <div className="portal-scroll min-h-0 flex-1 divide-y divide-[var(--border)] overflow-y-auto">
            {visibleTickets.length === 0 ? (
              <div className="p-8 text-center text-[12px] text-[var(--ink-secondary)]">
                Tidak ada tiket pada filter ini.
              </div>
            ) : (
              visibleTickets.map((t) => {
                const selected = t.id === activeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveId(t.id);
                      setPending(null);
                      setPendingProduct(null);
                    }}
                    className={cn(
                      "relative block w-full cursor-pointer px-4 py-3 text-left transition-colors",
                      selected ? "bg-[#FBF2F3]/75" : "hover:bg-[#FAFAF9]"
                    )}
                  >
                    {selected && (
                      <span className="absolute top-0 bottom-0 left-0 w-[3px] bg-[#8B1E2B]" />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-stone-500">
                        {formatHistoryDate(t.createdAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {t.unreadForAdmin > 0 && (
                          <span className="rounded-[6px] bg-[var(--brand)] px-1.5 text-[10px] font-semibold leading-4 text-white">
                            {t.unreadForAdmin}
                          </span>
                        )}
                        <Badge variant={t.isExpired ? "secondary" : "success"}>
                          {t.isExpired ? "Sesi habis" : "Berlangsung"}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-1 truncate text-[13px] font-semibold text-stone-900">
                      {t.user.name}
                    </div>
                    <div className="truncate text-xs text-stone-600">
                      {cleanChatLabel(t.subject)}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-stone-400">
                        {t.user.clientCode || "CW/-"}
                      </span>
                      {t.user.adminTag && (
                        <Badge variant="default" className="py-0 text-[10px]">
                          {t.user.adminTag}
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Thread */}
        <section className="flex min-h-0 flex-col overflow-hidden bg-[#FAFAF9] lg:col-span-8">
          {activeTicket ? (
            <>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[#E4E4E0] bg-white px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-stone-950">
                      {activeTicket.user.name}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {activeTicket.user.clientCode || "CW/-"}
                    </Badge>
                    <span className="text-[11px] text-stone-400">
                      {formatHistoryDate(activeTicket.createdAt)}
                    </span>
                  </div>
                  <div className="truncate text-xs text-stone-500">
                    {cleanChatLabel(activeTicket.subject)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-stone-400" />
                    <Input
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      placeholder="Tag privat"
                      className="h-8 w-32 text-xs"
                    />
                    <Button variant="dark" size="sm" onClick={saveTag}>
                      {tagSaved ? "Tersimpan" : "Simpan"}
                    </Button>
                  </div>
                  <select
                    value={activeTicket.isExpired ? "CLOSED" : "IN_PROGRESS"}
                    onChange={(e) => changeStatus(e.target.value)}
                    className="h-9 cursor-pointer rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    <option value="IN_PROGRESS">Sedang berlangsung</option>
                    <option value="CLOSED">Akhiri chat</option>
                  </select>
                </div>
              </div>

              <div
                ref={chatScrollRef}
                className="portal-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5"
              >
                {messages.map((m) => {
                  const isAdmin = m.senderRole === "ADMIN";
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
                        isAdmin ? "items-end" : "items-start"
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
                            isAdmin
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
                })}
              </div>

              {activeTicket.isExpired ? (
                <div className="shrink-0 border-t border-[#E4E4E0] bg-white px-4 py-3 text-center text-xs text-stone-500">
                  Sesi telah berakhir
                </div>
              ) : (
                <form
                  onSubmit={sendReply}
                  className="shrink-0 space-y-2.5 border-t border-[#E4E4E0] bg-white p-3"
                >
                  {/* Quick reply shortcuts (localStorage only) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {shortcuts.map((s) => (
                      <div
                        key={s.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E0] bg-[#FAFAF9] px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:border-stone-300"
                      >
                        <button
                          type="button"
                          onClick={() => applyShortcut(s.text)}
                          title={`Kirim: ${s.text}`}
                          className="cursor-pointer hover:text-stone-950"
                        >
                          {s.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeShortcut(s.id)}
                          aria-label={`Hapus shortcut ${s.label}`}
                          className="cursor-pointer text-stone-400 hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAddingShortcut((v) => !v)}
                      title="Tambah shortcut balasan"
                      className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-md border border-dashed border-stone-300 text-stone-500 hover:border-stone-500 hover:text-stone-900"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  {addingShortcut && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E4E4E0] bg-[#FAFAF9] p-2">
                      <Input
                        value={newShortcutLabel}
                        onChange={(e) => setNewShortcutLabel(e.target.value)}
                        placeholder="Label"
                        className="h-8 w-32 text-xs"
                      />
                      <Input
                        value={newShortcutText}
                        onChange={(e) => setNewShortcutText(e.target.value)}
                        placeholder="Teks balasan cepat"
                        className="h-8 min-w-[160px] flex-1 text-xs"
                      />
                      <Button size="sm" onClick={addShortcut}>
                        Simpan
                      </Button>
                    </div>
                  )}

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
                      targetUserId={activeTicket.user.id}
                      disabled={sending || uploading}
                      onPickImage={(f) => handleUpload(f, "IMAGE")}
                      onPickFile={(f) => handleUpload(f, "FILE")}
                      onPickProduct={handlePickProduct}
                    />
                    <Textarea
                      ref={replyRef}
                      rows={1}
                      value={reply}
                      onChange={(e) => {
                        setReply(e.target.value);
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
                          ? "Tambahkan pesan untuk produk ini..."
                          : "Balas pesan..."
                      }
                      className="portal-scroll max-h-[116px] min-h-[36px] flex-1 resize-none overflow-y-auto"
                    />
                    <Button
                      type="submit"
                      disabled={!canSend}
                      className="h-9 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{uploading ? "Unggah..." : "Balas"}</span>
                    </Button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-xs text-stone-400">
              Pilih tiket dari daftar di kiri.
            </div>
          )}
        </section>
      </div>

      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
