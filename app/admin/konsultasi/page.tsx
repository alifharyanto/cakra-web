"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { formatDateTimeID } from "@/src/lib/format";

interface ConsultationRow {
  id: string;
  name: string;
  company: string;
  email: string;
  whatsapp: string;
  projectType: string;
  source: string | null;
  notes: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
}

export default function AdminConsultationsPage() {
  const [rows, setRows] = useState<ConsultationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/consultations", { cache: "no-store" });
      const data = await res.json();
      setRows(data.consultations || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/consultations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const removeRow = async (id: string) => {
    if (!confirm("Hapus data konsultasi ini?")) return;
    await fetch(`/api/consultations/${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
          Konsultasi Masuk
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Prospek dari formulir konsultasi dan kalkulator custom pack.
        </p>
      </div>

      {loading ? (
        <Card className="px-6 py-12 text-center text-sm text-[var(--ink-secondary)]">
          Memuat data konsultasi...
        </Card>
      ) : rows.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-[var(--ink-secondary)]">
          Belum ada permintaan konsultasi masuk.
        </Card>
      ) : (
        <Card className="divide-y divide-[var(--border)] overflow-hidden">
          {rows.map((c) => {
            const digits = c.whatsapp.replace(/\D/g, "");
            const waNumber = digits.startsWith("0")
              ? `62${digits.slice(1)}`
              : digits;
            return (
              <article key={c.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--ink)]">
                      {c.name} ({c.company})
                    </h2>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                      <span>{c.email}</span>
                      <span>{c.whatsapp}</span>
                      <span className="font-medium text-[var(--ink)]">
                        {c.projectType}
                      </span>
                      <span>{formatDateTimeID(c.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={c.status}
                      onChange={(e) => updateStatus(c.id, e.target.value)}
                      className="h-8 rounded-md border border-[var(--border)] bg-white px-2 text-xs font-medium text-[var(--ink)] focus:border-[#8B1E2B] focus:outline-none"
                    >
                      <option value="NEW">Baru</option>
                      <option value="CONTACTED">Dihubungi</option>
                      <option value="PROPOSAL">Penawaran</option>
                      <option value="CLOSED">Selesai</option>
                    </select>
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                          `Halo ${c.name} dari ${c.company}, terima kasih telah menghubungi CakraWeb terkait ${c.projectType}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-teal-700" />
                        WhatsApp
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="text-[var(--ink-secondary)] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => removeRow(c.id)}
                      aria-label={`Hapus konsultasi ${c.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {c.notes && (
                  <pre className="whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3 font-sans text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {c.notes}
                  </pre>
                )}
              </article>
            );
          })}
        </Card>
      )}
    </div>
  );
}
