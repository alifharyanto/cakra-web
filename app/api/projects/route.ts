import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { generateCode } from "@/src/lib/format";
import {
  DEFAULT_WORKFLOW_STEPS,
  computeStepProgress,
  generateProjectPublicId,
  normalizeStageKey,
  normalizeWorkflowSteps,
  resolveSummarySentence,
} from "@/src/lib/project-progress";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { projectSchema } from "@/src/lib/validation";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");
  const isAdminScope = scope === "admin" && user.role === "ADMIN";

  const projects = await prisma.clientProject.findMany({
    where: isAdminScope ? {} : { userId: user.id },
    include: {
      user: {
        select: { id: true, clientCode: true, name: true, email: true, phone: true },
      },
      order: {
        select: { invoiceNumber: true, amount: true, status: true },
      },
      updates: {
        where: isAdminScope ? {} : { isInternal: false },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const enriched = projects.map((p) => {
    const workflowSteps = normalizeWorkflowSteps(p.workflowSteps);
    const currentStepIndex = Math.max(
      0,
      Math.min(workflowSteps.length - 1, p.currentStepIndex)
    );
    const stepLabel = workflowSteps[currentStepIndex] ?? "Desain";
    const progress = computeStepProgress({
      scheduleConfirmed: p.scheduleConfirmed,
      currentStepIndex,
      totalSteps: workflowSteps.length,
      completedAt: p.completedAt,
    });
    const summarySentenceResolved = resolveSummarySentence({
      scheduleConfirmed: p.scheduleConfirmed,
      status: p.status,
      summarySentence: p.summarySentence,
      progress,
      stepLabel,
      completedAt: p.completedAt,
    });
    return {
      ...p,
      status: normalizeStageKey(p.status),
      workflowSteps,
      currentStepIndex,
      currentStepLabel: stepLabel,
      progress,
      summarySentenceResolved,
      tasks: [],
      latestUpdate: p.updates[0] ?? null,
    };
  });

  return NextResponse.json({ projects: enriched });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  try {
    const body = await request.json();
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid." },
        { status: 400 }
      );
    }

    const steps = parsed.data.workflowSteps?.length
      ? parsed.data.workflowSteps
      : [...DEFAULT_WORKFLOW_STEPS];
    const scheduleConfirmed = Boolean(parsed.data.scheduleConfirmed);
    const summarySentence = parsed.data.summarySentence?.trim() || null;

    const project = await prisma.clientProject.create({
      data: {
        publicId: generateProjectPublicId(),
        code: parsed.data.code || generateCode("CW"),
        userId: parsed.data.userId,
        title: parsed.data.websiteName?.trim() || parsed.data.title,
        websiteName: parsed.data.websiteName?.trim() || parsed.data.title,
        description: parsed.data.description?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        contactEmail: parsed.data.contactEmail?.trim() || null,
        contactWhatsapp: parsed.data.contactWhatsapp?.trim() || null,
        picName: parsed.data.picName?.trim() || user.name,
        packageName: parsed.data.packageName,
        domain: parsed.data.domain?.trim() || null,
        demoUrl: parsed.data.demoUrl?.trim() || null,
        status: "DESIGN",
        workflowSteps: steps,
        currentStepIndex: 0,
        scheduleConfirmed,
        summarySentence,
        progress: scheduleConfirmed
          ? computeStepProgress({
              scheduleConfirmed,
              currentStepIndex: 0,
              totalSteps: steps.length,
            })
          : 0,
        statusLabel: resolveSummarySentence({
          scheduleConfirmed,
          status: "DESIGN",
          summarySentence,
          progress: 0,
          stepLabel: steps[0],
        }),
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    console.error("Create project error:", err);
    return NextResponse.json(
      { error: "Gagal membuat proyek klien. Pastikan kode proyek unik." },
      { status: 500 }
    );
  }
}
