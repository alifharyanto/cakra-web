"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { ProgressBar } from "@/src/components/ui/progress";
import { formatDateID } from "@/src/lib/format";
import type { ProjectDetailData, ProjectUpdateItem } from "./types";

interface ClientProjectViewProps {
  project: ProjectDetailData;
  onEditDetails?: () => void;
  previewMode?: boolean;
  draftUpdate?: {
    body: string;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    authorName?: string;
  } | null;
}

function isSafeExternalUrl(url: string): boolean {
  return url.startsWith("http://") || url.startsWith("https://");
}

function ActionButton({
  href,
  label,
  previewMode,
}: {
  href: string;
  label: string;
  previewMode?: boolean;
}) {
  if (previewMode) {
    return (
      <span
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--brand)] px-4 text-[14px] font-medium text-white"
        aria-disabled="true"
      >
        {label}
      </span>
    );
  }
  if (isSafeExternalUrl(href)) {
    return (
      <Button asChild>
        <a href={href} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      </Button>
    );
  }
  return (
    <Button asChild>
      <Link href={href || "/dashboard/cs"}>{label}</Link>
    </Button>
  );
}

export function ClientProjectView({
  project,
  onEditDetails,
  previewMode = false,
  draftUpdate = null,
}: ClientProjectViewProps) {
  const steps =
    Array.isArray(project.workflowSteps) && project.workflowSteps.length >= 2
      ? project.workflowSteps
      : ["Desain", "Pengembangan", "Revisi", "Tayang"];

  const activeIdx = Math.max(
    0,
    Math.min(steps.length - 1, project.currentStepIndex ?? 0)
  );
  const isCompletedAll = Boolean(project.completedAt) || project.progress === 100;
  const activeLabel = steps[activeIdx] ?? "Desain";

  const publicUpdates: ProjectUpdateItem[] = project.updates.filter(
    (u) => !u.isInternal
  );
  const displayUpdates: ProjectUpdateItem[] =
    draftUpdate && draftUpdate.body.trim()
      ? [
          {
            id: "__draft__",
            projectId: project.id,
            authorName: draftUpdate.authorName || "Tim CakraWeb",
            body: draftUpdate.body.trim(),
            attachmentUrl: draftUpdate.attachmentUrl || null,
            attachmentName: draftUpdate.attachmentName || null,
            isInternal: false,
            createdAt: new Date().toISOString(),
          },
          ...publicUpdates,
        ]
      : publicUpdates;

  const projectTitle = project.websiteName || project.title;
  const [copiedFinal, setCopiedFinal] = useState(false);

  const handleCopyFinalUrl = async () => {
    if (!project.finalUrl || previewMode) return;
    try {
      await navigator.clipboard.writeText(project.finalUrl);
      setCopiedFinal(true);
      setTimeout(() => setCopiedFinal(false), 2000);
    } catch {
      // Fallback bila clipboard API tidak diizinkan
    }
  };

  return (
    <div className="space-y-8 text-[var(--ink)]">
      {/* 1. Nama proyek, status dalam satu kalimat, target selesai, Edit */}
      <header className="space-y-4 border-b border-[var(--border)] pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
              {projectTitle}
            </h1>
            <p className="max-w-2xl text-[14px] leading-relaxed text-[var(--ink-secondary)]">
              {project.summarySentenceResolved}
            </p>
          </div>
          {onEditDetails && !previewMode && (
            <Button variant="outline" size="sm" onClick={onEditDetails}>
              Edit
            </Button>
          )}
        </div>

        {/* Link demo ditampilkan di header hanya jika belum selesai (saat selesai tampil di blok hitam di atas riwayat update) */}
        {!project.finalUrl && project.demoUrl && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="outline" size="sm" asChild={!previewMode}>
              {previewMode ? (
                <span>Lihat demo</span>
              ) : (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Lihat demo
                </a>
              )}
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 text-[14px]">
          <span className="text-[var(--ink-secondary)]">
            Target selesai:{" "}
            <span className="font-medium text-[var(--ink)]">
              {project.dueDate
                ? formatDateID(project.dueDate)
                : "Belum dikonfirmasi"}
            </span>
          </span>
          <span className="font-semibold tabular-nums text-[var(--ink)]">
            Progres {project.progress}%
          </span>
        </div>

        <ProgressBar value={project.progress} label="Progres proyek" />
      </header>

      {/* 2. Tindakan yang ditunggu dari klien (disembunyikan bila kosong) */}
      {project.actionRequired && project.actionTitle?.trim() && (
        <section
          aria-label="Tindakan yang dibutuhkan dari Anda"
          className="flex flex-col gap-4 rounded-[12px] border border-[var(--brand-soft-border)] bg-[var(--brand-soft)] p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[var(--brand)]">
              Menunggu tindakan Anda
            </p>
            <p className="text-[18px] font-semibold text-[var(--ink)]">
              {project.actionTitle}
            </p>
            {project.actionDescription && (
              <p className="max-w-xl text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                {project.actionDescription}
              </p>
            )}
          </div>
          <ActionButton
            href={project.actionCtaUrl || "/dashboard/cs"}
            label={project.actionCtaLabel?.trim() || "Hubungi tim"}
            previewMode={previewMode}
          />
        </section>
      )}

      {/* 3. Stepper garis tipis (tanpa bulatan besar, bukan tab klik) */}
      <section className="space-y-4 border-b border-[var(--border)] pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-[var(--ink)]">
            Alur pengerjaan
          </h2>
          <span className="text-[12px] text-[var(--ink-secondary)]">
            {isCompletedAll
              ? "Semua tahap selesai"
              : project.scheduleConfirmed
              ? `Tahap sekarang: ${activeLabel}`
              : "Menunggu konfirmasi jadwal"}
          </span>
        </div>

        {/* Horizontal desktop stepper */}
        <ol
          className="hidden gap-3 sm:grid"
          style={{
            gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
          }}
        >
          {steps.map((label, idx) => {
            const done = isCompletedAll || idx < activeIdx;
            const active = !isCompletedAll && idx === activeIdx;
            return (
              <li key={`${label}-${idx}`} className="min-w-0 select-none">
                <div
                  className={`h-[3px] w-full ${
                    active
                      ? "bg-[var(--brand)]"
                      : done
                      ? "bg-[var(--ink)]"
                      : "bg-[var(--border)]"
                  }`}
                />
                <div className="mt-2.5 flex items-center gap-1.5">
                  {done && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`truncate text-[14px] ${
                      active
                        ? "font-semibold text-[var(--brand)]"
                        : done
                        ? "font-medium text-[var(--ink)]"
                        : "text-[var(--ink-secondary)]"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
                  {done ? "Selesai" : active ? (project.scheduleConfirmed ? "Sedang berjalan" : "Menunggu jadwal") : "Belum"}
                </p>
              </li>
            );
          })}
        </ol>

        {/* Vertical mobile stepper */}
        <ol className="divide-y divide-[var(--border)] sm:hidden">
          {steps.map((label, idx) => {
            const done = isCompletedAll || idx < activeIdx;
            const active = !isCompletedAll && idx === activeIdx;
            return (
              <li
                key={`${label}-${idx}`}
                className={`flex items-center justify-between gap-3 py-3 pl-3 select-none ${
                  active
                    ? "border-l-2 border-l-[var(--brand)]"
                    : done
                    ? "border-l-2 border-l-[var(--ink)]"
                    : "border-l-2 border-l-[var(--border)]"
                }`}
              >
                <span
                  className={`flex items-center gap-1.5 text-[14px] ${
                    active
                      ? "font-semibold text-[var(--brand)]"
                      : done
                      ? "font-medium text-[var(--ink)]"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  {done && (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {label}
                </span>
                <span className="text-[12px] text-[var(--ink-secondary)]">
                  {done ? "Selesai" : active ? (project.scheduleConfirmed ? "Berjalan" : "Menunggu jadwal") : "Belum"}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 4 & 5. Website publik (bila selesai) + Riwayat update + Panel samping */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-8">
          {project.finalUrl && (
            <div className="space-y-4 rounded-[12px] bg-[var(--ink)] p-5 text-white sm:p-6">
              <div className="space-y-1">
                <h2 className="text-[18px] font-semibold leading-snug text-white">
                  Website Anda sudah aktif
                </h2>
                <p className="text-[13px] leading-relaxed text-zinc-300">
                  Website sudah bisa diakses publik. Salin tautan di bawah atau
                  buka langsung di tab baru.
                </p>
              </div>

              <div className="flex flex-col gap-3 rounded-[10px] border border-white/15 bg-white/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 truncate select-all text-[13px] font-medium text-white">
                  {project.finalUrl}
                </span>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyFinalUrl}
                    disabled={previewMode}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-white/25 bg-transparent px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
                  >
                    {copiedFinal ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salin tautan</span>
                      </>
                    )}
                  </button>
                  {previewMode ? (
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[13px] font-medium text-[var(--ink)]">
                      <span>Buka website</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <a
                      href={project.finalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[13px] font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <span>Buka website</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h2 className="text-[18px] font-semibold text-[var(--ink)]">
              Riwayat update
            </h2>
          {displayUpdates.length === 0 ? (
            <p className="py-4 text-[14px] text-[var(--ink-secondary)]">
              Belum ada update dari tim. Perkembangan terbaru akan tampil di sini.
            </p>
          ) : (
            <ol className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {displayUpdates.map((item) => {
                const isDraft = item.id === "__draft__";
                return (
                  <li key={item.id} className="py-4">
                    <div className="flex flex-wrap items-baseline gap-3 text-[12px] text-[var(--ink-secondary)]">
                      <span className="tabular-nums">
                        {isDraft ? "Draf baru" : formatDateID(item.createdAt)}
                      </span>
                      <span>{item.authorName}</span>
                    </div>
                    <p className="mt-2 max-w-[68ch] whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--ink)]">
                      {item.body}
                    </p>
                    {item.attachmentUrl && (
                      <a
                        href={item.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-[12px] font-medium text-[var(--brand)] underline underline-offset-4 hover:text-[var(--brand-hover)]"
                      >
                        {item.attachmentName?.trim() || "Lihat tautan"}
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          </div>
        </section>

        <aside className="space-y-6 text-[14px] lg:col-span-4 lg:border-l lg:border-[var(--border)] lg:pl-8">
          <div className="space-y-2">
            <h2 className="text-[14px] font-semibold text-[var(--ink)]">
              Deskripsi
            </h2>
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink-secondary)]">
              {project.description || "Belum ada deskripsi proyek."}
            </p>
          </div>

          <dl className="space-y-3 border-t border-[var(--border)] pt-5 text-[12px]">
            <div>
              <dt className="text-[var(--ink-secondary)]">Paket</dt>
              <dd className="mt-0.5 font-medium text-[var(--ink)]">
                {project.packageName}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-secondary)]">Domain</dt>
              <dd className="mt-0.5 font-medium text-[var(--ink)]">
                {project.domain || "Belum ditentukan"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-secondary)]">Invoice terkait</dt>
              <dd className="mt-0.5">
                {project.order?.invoiceNumber ? (
                  <Link
                    href={`/transaksi/client/${project.order.invoiceNumber}`}
                    className="font-medium text-[var(--brand)] underline underline-offset-4 hover:text-[var(--brand-hover)]"
                  >
                    {project.order.invoiceNumber}
                  </Link>
                ) : (
                  <span className="text-[var(--ink-secondary)]">
                    Tidak ada invoice
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-secondary)]">Kontak PIC</dt>
              <dd className="mt-0.5 font-medium text-[var(--ink)]">
                {project.picName || "Tim CakraWeb"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-secondary)]">Kontak Anda</dt>
              <dd className="mt-0.5 space-y-0.5 text-[var(--ink-secondary)]">
                <p>{project.contactName || project.user?.name || "-"}</p>
                <p>{project.contactEmail || project.user?.email || "-"}</p>
                <p>{project.contactWhatsapp || project.user?.phone || "-"}</p>
              </dd>
            </div>
          </dl>

          {!previewMode && (
            <div className="border-t border-[var(--border)] pt-5">
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href="/dashboard/cs">Chat CS</Link>
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
