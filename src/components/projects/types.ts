export type ProjectStageKey =
  | "DISCOVERY"
  | "DESIGN"
  | "DEVELOPMENT"
  | "REVIEW"
  | "LIVE";

export interface ProjectTaskItem {
  id: string;
  projectId: string;
  stage: ProjectStageKey | "MAINTENANCE";
  title: string;
  isCompleted: boolean;
  completedAt: string | null;
  sortOrder: number;
}

export interface ProjectUpdateItem {
  id: string;
  projectId: string;
  authorName: string;
  body: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  isInternal: boolean;
  createdAt: string;
}

export interface ProjectDetailData {
  id: string;
  publicId: string;
  code: string;
  userId: string;
  title: string;
  websiteName: string | null;
  description: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactWhatsapp: string | null;
  picName: string | null;
  packageName: string;
  domain: string | null;
  demoUrl: string | null;
  finalUrl: string | null;
  completedAt: string | null;
  status: ProjectStageKey;
  workflowSteps: string[];
  currentStepIndex: number;
  currentStepLabel?: string;
  summarySentence: string | null;
  summarySentenceResolved: string;
  scheduleConfirmed: boolean;
  actionRequired: boolean;
  actionTitle: string | null;
  actionDescription: string | null;
  actionCtaLabel: string | null;
  actionCtaUrl: string | null;
  progress: number;
  startDate: string;
  dueDate: string | null;
  updatedAt: string;
  user?: {
    id: string;
    clientCode: string | null;
    name: string;
    email: string;
    phone: string | null;
  };
  order?: {
    invoiceNumber: string;
    amount: number;
    status: string;
  } | null;
  latestUpdate?: ProjectUpdateItem | null;
  tasks: ProjectTaskItem[];
  updates: ProjectUpdateItem[];
}

export const STAGE_ORDER: Array<{ key: ProjectStageKey; label: string }> = [
  { key: "DISCOVERY", label: "Riset" },
  { key: "DESIGN", label: "Desain" },
  { key: "DEVELOPMENT", label: "Pengembangan" },
  { key: "REVIEW", label: "Revisi" },
  { key: "LIVE", label: "Tayang" },
];

export function stageIndexOf(stage: string): number {
  const normalized = stage === "MAINTENANCE" ? "LIVE" : stage;
  const idx = STAGE_ORDER.findIndex((s) => s.key === normalized);
  return idx >= 0 ? idx : 0;
}

export function stageLabelOf(stage: string): string {
  return STAGE_ORDER[stageIndexOf(stage)]?.label ?? "Desain";
}
