"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { ProjectDetailData } from "@/src/components/projects/types";
import { Button } from "@/src/components/ui/button";
import { ConfirmDialog, Dialog } from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { ErrorState, Skeleton } from "@/src/components/ui/states";
import { Textarea } from "@/src/components/ui/textarea";
import { useToast } from "@/src/components/ui/toast";
import { formatDateTimeID } from "@/src/lib/format";

function AdminProjectDetailInner() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id;
  const { showToast } = useToast();

  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tahap state & dialog Atur tahap
  const [stepBusy, setStepBusy] = useState(false);
  const [stepsDialogOpen, setStepsDialogOpen] = useState(false);
  const [stepsDraft, setStepsDraft] = useState<string[]>([]);
  const [newStepLabel, setNewStepLabel] = useState("");
  const [savingSteps, setSavingSteps] = useState(false);

  // Dialog Selesaikan proyek / Ubah link final
  const [completeOpen, setCompleteOpen] = useState(false);
  const [finalUrl, setFinalUrl] = useState("");
  const [completing, setCompleting] = useState(false);

  // Detail (target selesai & link demo)
  const [dueDate, setDueDate] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [savingDetail, setSavingDetail] = useState(false);

  // Update untuk klien
  const [updateBody, setUpdateBody] = useState("");
  const [updateLink, setUpdateLink] = useState("");
  const [updateLinkName, setUpdateLinkName] = useState("");
  const [updateIsInternal, setUpdateIsInternal] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [postingUpdate, setPostingUpdate] = useState(false);
  const [pendingDeleteUpdateId, setPendingDeleteUpdateId] = useState<
    string | null
  >(null);

  // Minta tindakan klien (tertutup default kecuali ada permintaan aktif)
  const [actionOpen, setActionOpen] = useState(false);
  const [actionRequired, setActionRequired] = useState(false);
  const [actionTitle, setActionTitle] = useState("");
  const [actionDescription, setActionDescription] = useState("");
  const [actionCtaLabel, setActionCtaLabel] = useState("Kirim via CS");
  const [actionCtaUrl, setActionCtaUrl] = useState("/dashboard/cs");
  const [savingAction, setSavingAction] = useState(false);

  const hydrate = (p: ProjectDetailData) => {
    setDueDate(p.dueDate ? p.dueDate.slice(0, 10) : "");
    setDemoUrl(p.demoUrl || "");
    setFinalUrl(
      p.finalUrl || p.demoUrl || (p.domain ? `https://${p.domain}` : "")
    );
    setActionRequired(p.actionRequired);
    setActionOpen(p.actionRequired);
    setActionTitle(p.actionTitle || "");
    setActionDescription(p.actionDescription || "");
    setActionCtaLabel(p.actionCtaLabel || "Kirim via CS");
    setActionCtaUrl(p.actionCtaUrl || "/dashboard/cs");
  };

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Proyek tidak ditemukan.");
        return;
      }
      setProject(data.project);
      hydrate(data.project);
    } catch {
      setError("Koneksi bermasalah. Proyek belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const patchProject = async (
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    if (!projectId) return false;
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Perubahan gagal disimpan.", "error");
      return false;
    }
    setProject(data.project);
    showToast(successMsg, "success");
    return true;
  };

  const handleStartProject = async () => {
    setStepBusy(true);
    try {
      await patchProject(
        { scheduleConfirmed: true, currentStepIndex: 0 },
        "Proyek dimulai."
      );
    } finally {
      setStepBusy(false);
    }
  };

  const handleMoveStep = async (nextIdx: number, label: string) => {
    setStepBusy(true);
    try {
      await patchProject(
        { scheduleConfirmed: true, currentStepIndex: nextIdx },
        `Pindah ke ${label}.`
      );
    } finally {
      setStepBusy(false);
    }
  };

  const openStepsDialog = () => {
    if (!project) return;
    const current =
      Array.isArray(project.workflowSteps) && project.workflowSteps.length >= 2
        ? project.workflowSteps
        : ["Desain", "Pengembangan", "Revisi", "Tayang"];
    setStepsDraft([...current]);
    setNewStepLabel("");
    setStepsDialogOpen(true);
  };

  const moveDraftStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= stepsDraft.length) return;
    const next = [...stepsDraft];
    [next[idx], next[target]] = [next[target], next[idx]];
    setStepsDraft(next);
  };

  const saveSteps = async () => {
    const cleaned = stepsDraft.map((s) => s.trim()).filter(Boolean);
    if (cleaned.length < 2) {
      showToast("Minimal harus ada 2 tahap.", "error");
      return;
    }
    setSavingSteps(true);
    try {
      const ok = await patchProject(
        { workflowSteps: cleaned },
        "Tahap diperbarui."
      );
      if (ok) setStepsDialogOpen(false);
    } finally {
      setSavingSteps(false);
    }
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDetail(true);
    try {
      await patchProject({ dueDate, demoUrl }, "Detail disimpan.");
    } finally {
      setSavingDetail(false);
    }
  };

  const handleCompleteProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompleting(true);
    try {
      const ok = await patchProject(
        { completeProject: true, finalUrl: finalUrl.trim() },
        "Link final disimpan."
      );
      if (ok) {
        setActionRequired(false);
        setActionOpen(false);
        setCompleteOpen(false);
      }
    } finally {
      setCompleting(false);
    }
  };

  const handleSaveAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      const ok = await patchProject(
        {
          actionRequired,
          actionTitle: actionRequired ? actionTitle : "",
          actionDescription: actionRequired ? actionDescription : "",
          actionCtaLabel: actionRequired ? actionCtaLabel : "",
          actionCtaUrl: actionRequired ? actionCtaUrl : "",
        },
        actionRequired ? "Permintaan dikirim ke klien." : "Permintaan ditutup."
      );
      if (ok && !actionRequired) setActionOpen(false);
    } finally {
      setSavingAction(false);
    }
  };

  const uploadUpdateFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "cs_file");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengunggah file.", "error");
        return;
      }
      setUpdateLink(data.url);
      setUpdateLinkName(data.filename || file.name);
    } finally {
      setUploadingAttachment(false);
      e.target.value = "";
    }
  };

  const submitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !updateBody.trim()) return;
    setPostingUpdate(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: updateBody.trim(),
          attachmentUrl: updateLink.trim() || null,
          attachmentName: updateLinkName.trim() || null,
          isInternal: updateIsInternal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengirim update.", "error");
        return;
      }
      setUpdateBody("");
      setUpdateLink("");
      setUpdateLinkName("");
      const refreshed = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      if (refreshed.ok) {
        const d = await refreshed.json();
        setProject(d.project);
      }
      showToast(
        updateIsInternal ? "Catatan disimpan." : "Update terkirim.",
        "success"
      );
    } finally {
      setPostingUpdate(false);
    }
  };

  const deleteUpdate = async (updateId: string) => {
    if (!projectId) return;
    const res = await fetch(`/api/projects/${projectId}/updates/${updateId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPendingDeleteUpdateId(null);
      const refreshed = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      if (refreshed.ok) {
        const d = await refreshed.json();
        setProject(d.project);
      }
      showToast("Update dihapus.", "success");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[760px] space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-[760px]">
        <ErrorState
          message={error || "Proyek tidak ditemukan."}
          onRetry={load}
        />
      </div>
    );
  }

  const steps =
    Array.isArray(project.workflowSteps) && project.workflowSteps.length >= 2
      ? project.workflowSteps
      : ["Desain", "Pengembangan", "Revisi", "Tayang"];
  const activeIdx = Math.max(
    0,
    Math.min(steps.length - 1, project.currentStepIndex ?? 0)
  );
  const isCompleted = Boolean(project.completedAt);
  const hasNext = activeIdx < steps.length - 1;
  const nextLabel = hasNext ? steps[activeIdx + 1] : null;
  const prevLabel = activeIdx > 0 ? steps[activeIdx - 1] : null;

  return (
    <div className="mx-auto max-w-[760px] space-y-8 text-[var(--ink)]">
      {/* 1. Header */}
      <header className="space-y-3 border-b border-[var(--border)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <Link
            href="/admin/proyek"
            className="font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          >
            Kembali ke proyek klien
          </Link>
          <Link
            href={`/dashboard/proyek/${project.publicId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--brand)] hover:underline"
          >
            Lihat sebagai klien
          </Link>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight">
              {project.websiteName || project.title}
            </h1>
            <p className="text-[14px] text-[var(--ink-secondary)]">
              {project.contactName || project.user?.name || "-"} / Paket{" "}
              {project.packageName}
            </p>
          </div>
          <Button onClick={() => setCompleteOpen(true)}>
            {isCompleted ? "Ubah link final" : "Selesaikan proyek"}
          </Button>
        </div>
      </header>

      {/* 2. Tahap */}
      <section className="space-y-5 border-b border-[var(--border)] pb-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold">Tahap</h2>
          <Button variant="outline" size="sm" onClick={openStepsDialog}>
            Atur tahap
          </Button>
        </div>

        {/* Horizontal desktop stepper */}
        <ol
          className="hidden gap-3 sm:grid"
          style={{
            gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
          }}
        >
          {steps.map((label, idx) => {
            const done = isCompleted || (project.scheduleConfirmed && idx < activeIdx);
            const active = !isCompleted && project.scheduleConfirmed && idx === activeIdx;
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
              </li>
            );
          })}
        </ol>

        {/* Vertical mobile stepper */}
        <ol className="divide-y divide-[var(--border)] sm:hidden">
          {steps.map((label, idx) => {
            const done = isCompleted || (project.scheduleConfirmed && idx < activeIdx);
            const active = !isCompleted && project.scheduleConfirmed && idx === activeIdx;
            return (
              <li
                key={`${label}-${idx}`}
                className={`flex items-center justify-between gap-3 py-2.5 pl-3 select-none ${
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
                  {done && <Check className="h-3.5 w-3.5 shrink-0" />}
                  {label}
                </span>
              </li>
            );
          })}
        </ol>

        {!isCompleted && (
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {!project.scheduleConfirmed ? (
              <Button
                variant="secondary"
                loading={stepBusy}
                onClick={handleStartProject}
              >
                Mulai proyek
              </Button>
            ) : (
              hasNext &&
              nextLabel && (
                <Button
                  variant="secondary"
                  loading={stepBusy}
                  onClick={() => handleMoveStep(activeIdx + 1, nextLabel)}
                >
                  Lanjut ke {nextLabel}
                </Button>
              )
            )}
            {project.scheduleConfirmed && prevLabel && (
              <button
                type="button"
                disabled={stepBusy}
                onClick={() => handleMoveStep(activeIdx - 1, prevLabel)}
                className="cursor-pointer text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-50"
              >
                Kembali satu tahap
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3. Update untuk klien */}
      <section className="space-y-6 border-b border-[var(--border)] pb-8">
        <h2 className="text-[18px] font-semibold">Update untuk klien</h2>

        <form onSubmit={submitUpdate} className="space-y-3">
          <div className="flex flex-wrap items-center gap-5 text-[13px]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="visibility"
                checked={!updateIsInternal}
                onChange={() => setUpdateIsInternal(false)}
              />
              <span>Terlihat klien</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--ink-secondary)]">
              <input
                type="radio"
                name="visibility"
                checked={updateIsInternal}
                onChange={() => setUpdateIsInternal(true)}
              />
              <span>Catatan internal</span>
            </label>
          </div>

          <Textarea
            rows={4}
            required
            value={updateBody}
            onChange={(e) => setUpdateBody(e.target.value)}
            placeholder={
              updateIsInternal ? "Catatan internal..." : "Tulis update..."
            }
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              value={updateLink}
              onChange={(e) => setUpdateLink(e.target.value)}
              placeholder="Tautan (opsional)"
            />
            <div className="flex gap-2">
              <Input
                value={updateLinkName}
                onChange={(e) => setUpdateLinkName(e.target.value)}
                placeholder="Label tautan"
              />
              <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium hover:bg-[var(--bg)]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingAttachment ? "..." : "File"}</span>
                <input
                  type="file"
                  className="hidden"
                  disabled={uploadingAttachment}
                  onChange={uploadUpdateFile}
                />
              </label>
            </div>
          </div>

          <div>
            <Button
              type="submit"
              variant="outline"
              loading={postingUpdate}
              disabled={!updateBody.trim()}
            >
              {updateIsInternal ? "Simpan catatan" : "Kirim update"}
            </Button>
          </div>
        </form>

        {project.updates.length > 0 && (
          <ol className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {project.updates.map((u) => (
              <li
                key={u.id}
                className={`py-4 ${
                  u.isInternal ? "border-l-2 border-l-zinc-400 pl-4" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-3 text-[12px] text-[var(--ink-secondary)]">
                    <span className="tabular-nums">
                      {formatDateTimeID(u.createdAt)}
                    </span>
                    <span>{u.authorName}</span>
                    {u.isInternal && (
                      <span className="font-medium text-[var(--ink)]">
                        Internal
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteUpdateId(u.id)}
                    aria-label="Hapus update"
                    className="cursor-pointer p-1 text-[var(--ink-secondary)] hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed">
                  {u.body}
                </p>
                {u.attachmentUrl && (
                  <a
                    href={u.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-[12px] font-medium text-[var(--brand)] underline underline-offset-4"
                  >
                    {u.attachmentName?.trim() || "Lihat tautan"}
                  </a>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* 4. Detail */}
      <section className="space-y-4 border-b border-[var(--border)] pb-8">
        <h2 className="text-[18px] font-semibold">Detail</h2>
        <form onSubmit={handleSaveDetail} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="detail-due"
                className="text-[13px] font-medium"
              >
                Target selesai
              </label>
              <Input
                id="detail-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="detail-demo"
                className="text-[13px] font-medium"
              >
                Link demo
              </label>
              <Input
                id="detail-demo"
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://demo.contoh.id"
              />
            </div>
          </div>
          <Button type="submit" variant="outline" loading={savingDetail}>
            Simpan
          </Button>
        </form>
      </section>

      {/* 5. Minta tindakan klien (tertutup default, terbuka saat diklik atau aktif) */}
      <section className="space-y-4">
        <button
          type="button"
          onClick={() => setActionOpen((v) => !v)}
          aria-expanded={actionOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-3 py-1 text-left"
        >
          <span className="flex items-center gap-3">
            <h2 className="text-[18px] font-semibold">Minta tindakan klien</h2>
            {project.actionRequired && (
              <span className="rounded-[6px] bg-[var(--brand-soft)] px-2 py-0.5 text-[12px] font-medium text-[var(--brand)]">
                Aktif
              </span>
            )}
          </span>
          {actionOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--ink-secondary)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--ink-secondary)]" />
          )}
        </button>

        {actionOpen && (
          <form onSubmit={handleSaveAction} className="space-y-4 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={actionRequired}
                onChange={(e) => setActionRequired(e.target.checked)}
              />
              <span>Tampilkan permintaan ke klien</span>
            </label>

            {actionRequired && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium">
                    Judul permintaan
                  </label>
                  <Input
                    required
                    value={actionTitle}
                    onChange={(e) => setActionTitle(e.target.value)}
                    placeholder="Kirim logo"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium">Keterangan</label>
                  <Textarea
                    rows={2}
                    value={actionDescription}
                    onChange={(e) => setActionDescription(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium">
                      Teks tombol
                    </label>
                    <Input
                      required
                      value={actionCtaLabel}
                      onChange={(e) => setActionCtaLabel(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium">
                      Tujuan tautan
                    </label>
                    <Input
                      required
                      value={actionCtaUrl}
                      onChange={(e) => setActionCtaUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            <Button type="submit" variant="outline" loading={savingAction}>
              Simpan permintaan
            </Button>
          </form>
        )}
      </section>

      {/* Dialog Atur tahap */}
      <Dialog
        open={stepsDialogOpen}
        onClose={() => setStepsDialogOpen(false)}
        title="Atur tahap"
        className="max-w-md"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {stepsDraft.map((label, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <Input
                  value={label}
                  onChange={(e) => {
                    const next = [...stepsDraft];
                    next[idx] = e.target.value;
                    setStepsDraft(next);
                  }}
                  aria-label={`Tahap ${idx + 1}`}
                  className="h-9"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={idx === 0}
                  onClick={() => moveDraftStep(idx, -1)}
                  aria-label="Naikkan urutan"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={idx === stepsDraft.length - 1}
                  onClick={() => moveDraftStep(idx, 1)}
                  aria-label="Turunkan urutan"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={stepsDraft.length <= 2}
                  onClick={() =>
                    setStepsDraft((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`Hapus ${label}`}
                  className="hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 border-t border-[var(--border)] pt-3">
            <Input
              value={newStepLabel}
              onChange={(e) => setNewStepLabel(e.target.value)}
              placeholder="Tahap baru"
              className="h-9"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!newStepLabel.trim() || stepsDraft.length >= 12}
              onClick={() => {
                setStepsDraft((prev) => [...prev, newStepLabel.trim()]);
                setNewStepLabel("");
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </Button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStepsDialogOpen(false)}
            >
              Batal
            </Button>
            <Button type="button" loading={savingSteps} onClick={saveSteps}>
              Simpan tahap
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dialog Selesaikan proyek / Ubah link final */}
      <Dialog
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title={isCompleted ? "Ubah link final" : "Selesaikan proyek"}
        className="max-w-md"
      >
        <form onSubmit={handleCompleteProject} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="final-project-url"
              className="text-[13px] font-medium"
            >
              Link proyek final
            </label>
            <Input
              id="final-project-url"
              type="url"
              required
              value={finalUrl}
              onChange={(e) => setFinalUrl(e.target.value)}
              placeholder="https://contoh.id"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCompleteOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" loading={completing}>
              {isCompleted ? "Simpan" : "Selesaikan proyek"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDeleteUpdateId)}
        onClose={() => setPendingDeleteUpdateId(null)}
        onConfirm={() =>
          pendingDeleteUpdateId
            ? deleteUpdate(pendingDeleteUpdateId)
            : undefined
        }
        title="Hapus update ini?"
        description="Update yang dihapus tidak dapat dikembalikan."
        confirmLabel="Hapus"
      />
    </div>
  );
}

export default function AdminProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[760px] text-[14px] text-[var(--ink-secondary)]">
          Memuat proyek...
        </div>
      }
    >
      <AdminProjectDetailInner />
    </Suspense>
  );
}
