import crypto from "crypto";
import { ProjectStatus } from "@prisma/client";
import { prisma } from "./prisma";

export const DEFAULT_WORKFLOW_STEPS = [
  "Desain",
  "Pengembangan",
  "Revisi",
  "Tayang",
];

export type StageKey =
  | "DISCOVERY"
  | "DESIGN"
  | "DEVELOPMENT"
  | "REVIEW"
  | "LIVE";

export interface StageDefinition {
  key: StageKey;
  label: string;
  order: number;
  defaultSummary: string;
  defaultTasks: string[];
}

export const PROJECT_STAGES: StageDefinition[] = [
  {
    key: "DISCOVERY",
    label: "Riset",
    order: 0,
    defaultSummary: "Tim sedang mempelajari kebutuhan proyek Anda.",
    defaultTasks: [],
  },
  {
    key: "DESIGN",
    label: "Desain",
    order: 1,
    defaultSummary: "Desain tampilan website sedang dikerjakan.",
    defaultTasks: [],
  },
  {
    key: "DEVELOPMENT",
    label: "Pengembangan",
    order: 2,
    defaultSummary: "Website sedang dibangun sesuai desain.",
    defaultTasks: [],
  },
  {
    key: "REVIEW",
    label: "Revisi",
    order: 3,
    defaultSummary: "Website siap dicek dan masuk tahap revisi.",
    defaultTasks: [],
  },
  {
    key: "LIVE",
    label: "Tayang",
    order: 4,
    defaultSummary: "Website Anda sudah tayang.",
    defaultTasks: [],
  },
];

export function generateProjectPublicId(): string {
  return crypto.randomBytes(12).toString("base64url");
}

export function normalizeWorkflowSteps(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((s) => (typeof s === "string" ? s.trim() : ""))
      .filter(Boolean)
      .slice(0, 12);
    if (cleaned.length >= 2) return cleaned;
  }
  return [...DEFAULT_WORKFLOW_STEPS];
}

export function mapStepToStatus(
  stepLabel: string,
  stepIndex: number,
  totalSteps: number,
  completedAt?: Date | string | null
): ProjectStatus {
  if (completedAt) return "LIVE";
  const lower = stepLabel.toLowerCase();
  if (lower.includes("tayang") || lower.includes("selesai") || lower.includes("live")) {
    return "LIVE";
  }
  if (lower.includes("revisi") || lower.includes("uji") || lower.includes("review")) {
    return "REVIEW";
  }
  if (
    lower.includes("kembang") ||
    lower.includes("dev") ||
    lower.includes("build") ||
    lower.includes("coding")
  ) {
    return "DEVELOPMENT";
  }
  if (lower.includes("desain") || lower.includes("design")) {
    return "DESIGN";
  }
  if (stepIndex >= totalSteps - 1) return "LIVE";
  if (stepIndex === 0) return "DESIGN";
  return "DEVELOPMENT";
}

export function normalizeStageKey(status: string | null | undefined): StageKey {
  if (status === "MAINTENANCE" || status === "LIVE") return "LIVE";
  if (status === "REVIEW") return "REVIEW";
  if (status === "DEVELOPMENT") return "DEVELOPMENT";
  if (status === "DESIGN") return "DESIGN";
  return "DISCOVERY";
}

export function getStageIndex(status: string | null | undefined): number {
  const key = normalizeStageKey(status);
  return PROJECT_STAGES.findIndex((s) => s.key === key);
}

export function getStageLabel(status: string | null | undefined): string {
  const key = normalizeStageKey(status);
  return PROJECT_STAGES.find((s) => s.key === key)?.label ?? "Desain";
}

export function computeStepProgress(params: {
  scheduleConfirmed: boolean;
  currentStepIndex: number;
  totalSteps: number;
  completedAt?: Date | string | null;
}): number {
  if (params.completedAt) return 100;
  if (!params.scheduleConfirmed) return 0;
  const total = Math.max(1, params.totalSteps);
  const idx = Math.max(0, Math.min(total - 1, params.currentStepIndex));
  return Math.min(95, Math.round(((idx + 1) / total) * 100));
}

// Legacy alias kept so any remaining callers compile cleanly
export function computeProjectProgress(params: {
  scheduleConfirmed: boolean;
  tasks: Array<{ isCompleted: boolean }>;
  currentStepIndex?: number;
  totalSteps?: number;
  completedAt?: Date | string | null;
}): number {
  if (typeof params.totalSteps === "number" && params.totalSteps > 0) {
    return computeStepProgress({
      scheduleConfirmed: params.scheduleConfirmed,
      currentStepIndex: params.currentStepIndex ?? 0,
      totalSteps: params.totalSteps,
      completedAt: params.completedAt,
    });
  }
  if (params.completedAt) return 100;
  if (!params.scheduleConfirmed) return 0;
  if (params.tasks.length === 0) return 0;
  const done = params.tasks.filter((t) => t.isCompleted).length;
  return Math.round((done / params.tasks.length) * 100);
}

export function resolveSummarySentence(params: {
  scheduleConfirmed: boolean;
  status: string;
  summarySentence?: string | null;
  progress: number;
  stepLabel?: string | null;
  completedAt?: Date | string | null;
}): string {
  const custom = params.summarySentence?.trim();
  if (custom) return custom;

  if (params.completedAt || params.progress === 100) {
    return "Website Anda sudah tayang.";
  }
  if (!params.scheduleConfirmed) {
    return "Pembayaran diterima. Jadwal mulai belum dikonfirmasi.";
  }
  if (params.stepLabel?.trim()) {
    return `Tahap ${params.stepLabel.trim()} sedang dikerjakan.`;
  }

  const key = normalizeStageKey(params.status);
  const stage = PROJECT_STAGES.find((s) => s.key === key);
  return stage?.defaultSummary ?? "Proyek sedang disiapkan tim.";
}

export function buildDefaultTasksData(_projectId: string) {
  return [] as Array<{
    projectId: string;
    stage: ProjectStatus;
    title: string;
    isCompleted: boolean;
    sortOrder: number;
  }>;
}

export async function recalculateProjectProgress(projectId: string) {
  const project = await prisma.clientProject.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      scheduleConfirmed: true,
      status: true,
      summarySentence: true,
      workflowSteps: true,
      currentStepIndex: true,
      completedAt: true,
    },
  });
  if (!project) return null;

  const steps = normalizeWorkflowSteps(project.workflowSteps);
  const idx = Math.max(0, Math.min(steps.length - 1, project.currentStepIndex));
  const stepLabel = steps[idx] ?? "Desain";
  const progress = computeStepProgress({
    scheduleConfirmed: project.scheduleConfirmed,
    currentStepIndex: idx,
    totalSteps: steps.length,
    completedAt: project.completedAt,
  });
  const nextStatus = mapStepToStatus(
    stepLabel,
    idx,
    steps.length,
    project.completedAt
  );
  const statusLabel = resolveSummarySentence({
    scheduleConfirmed: project.scheduleConfirmed,
    status: nextStatus,
    summarySentence: project.summarySentence,
    progress,
    stepLabel,
    completedAt: project.completedAt,
  });

  return prisma.clientProject.update({
    where: { id: projectId },
    data: {
      progress,
      status: nextStatus,
      statusLabel,
      currentStepIndex: idx,
    },
    select: { id: true, progress: true, statusLabel: true, status: true },
  });
}
