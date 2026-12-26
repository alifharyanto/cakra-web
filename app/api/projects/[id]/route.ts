import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import {
  computeStepProgress,
  mapStepToStatus,
  normalizeStageKey,
  normalizeWorkflowSteps,
  recalculateProjectProgress,
  resolveSummarySentence,
} from "@/src/lib/project-progress";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { clientProjectUpdateSchema, projectSchema } from "@/src/lib/validation";

async function loadSerializedProject(id: string, isAdmin: boolean) {
  const project = await prisma.clientProject.findUnique({
    where: { id },
    include: {
      user: {
        select: { id: true, clientCode: true, name: true, email: true, phone: true },
      },
      order: {
        select: { invoiceNumber: true, amount: true, status: true },
      },
      updates: {
        where: isAdmin ? {} : { isInternal: false },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!project) return null;

  const workflowSteps = normalizeWorkflowSteps(project.workflowSteps);
  const currentStepIndex = Math.max(
    0,
    Math.min(workflowSteps.length - 1, project.currentStepIndex)
  );
  const stepLabel = workflowSteps[currentStepIndex] ?? "Desain";
  const progress = computeStepProgress({
    scheduleConfirmed: project.scheduleConfirmed,
    currentStepIndex,
    totalSteps: workflowSteps.length,
    completedAt: project.completedAt,
  });
  const stage = normalizeStageKey(project.status);
  const summarySentenceResolved = resolveSummarySentence({
    scheduleConfirmed: project.scheduleConfirmed,
    status: stage,
    summarySentence: project.summarySentence,
    progress,
    stepLabel,
    completedAt: project.completedAt,
  });

  return {
    ...project,
    status: stage,
    workflowSteps,
    currentStepIndex,
    currentStepLabel: stepLabel,
    progress,
    summarySentenceResolved,
    tasks: [],
  };
}

async function resolveProjectAccess(
  key: string,
  user: { id: string; role: string }
) {
  if (user.role === "ADMIN") {
    return prisma.clientProject.findFirst({
      where: { OR: [{ publicId: key }, { id: key }] },
    });
  }
  return prisma.clientProject.findFirst({
    where: { publicId: key, userId: user.id },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const check = await resolveProjectAccess(id, user);
  if (!check) {
    return NextResponse.json(
      { error: "Proyek tidak ditemukan." },
      { status: 404 }
    );
  }

  const project = await loadSerializedProject(check.id, user.role === "ADMIN");
  return NextResponse.json({ project });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const existing = await resolveProjectAccess(id, user);
  if (!existing) {
    return NextResponse.json(
      { error: "Proyek tidak ditemukan." },
      { status: 404 }
    );
  }

  const body = await request.json();

  if (user.role !== "ADMIN") {
    const parsedClient = clientProjectUpdateSchema.safeParse(body);
    if (!parsedClient.success) {
      return NextResponse.json(
        { error: parsedClient.error.issues[0]?.message ?? "Data proyek tidak valid." },
        { status: 400 }
      );
    }

    await prisma.clientProject.update({
      where: { id: existing.id },
      data: {
        title: parsedClient.data.websiteName,
        websiteName: parsedClient.data.websiteName,
        description: parsedClient.data.description,
        contactName: parsedClient.data.contactName,
        contactEmail: parsedClient.data.contactEmail.toLowerCase(),
        contactWhatsapp: parsedClient.data.contactWhatsapp,
      },
    });
    const project = await loadSerializedProject(existing.id, false);
    return NextResponse.json({ project });
  }

  const parsed = projectSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const steps = parsed.data.workflowSteps
    ? normalizeWorkflowSteps(parsed.data.workflowSteps)
    : normalizeWorkflowSteps(existing.workflowSteps);

  const isCompleting = parsed.data.completeProject === true;
  const nextStepIndex = isCompleting
    ? steps.length - 1
    : parsed.data.currentStepIndex !== undefined
    ? Math.max(0, Math.min(steps.length - 1, parsed.data.currentStepIndex))
    : Math.max(0, Math.min(steps.length - 1, existing.currentStepIndex));

  const nextCompletedAt = isCompleting
    ? existing.completedAt ?? new Date()
    : parsed.data.currentStepIndex !== undefined &&
      parsed.data.currentStepIndex < steps.length - 1
    ? null
    : undefined;

  const finalUrlValue =
    parsed.data.finalUrl === ""
      ? null
      : parsed.data.finalUrl !== undefined
      ? parsed.data.finalUrl
      : undefined;

  await prisma.clientProject.update({
    where: { id: existing.id },
    data: {
      title: parsed.data.websiteName || parsed.data.title,
      websiteName:
        parsed.data.websiteName === "" ? null : parsed.data.websiteName,
      description:
        parsed.data.description === "" ? null : parsed.data.description,
      contactName:
        parsed.data.contactName === "" ? null : parsed.data.contactName,
      contactEmail:
        parsed.data.contactEmail === "" ? null : parsed.data.contactEmail,
      contactWhatsapp:
        parsed.data.contactWhatsapp === "" ? null : parsed.data.contactWhatsapp,
      picName: parsed.data.picName === "" ? null : parsed.data.picName,
      packageName: parsed.data.packageName,
      domain: parsed.data.domain === "" ? null : parsed.data.domain,
      demoUrl:
        parsed.data.demoUrl === ""
          ? null
          : parsed.data.demoUrl !== undefined
          ? parsed.data.demoUrl
          : undefined,
      finalUrl: finalUrlValue,
      workflowSteps: parsed.data.workflowSteps ? steps : undefined,
      currentStepIndex: nextStepIndex,
      status: mapStepToStatus(
        steps[nextStepIndex] ?? "Desain",
        nextStepIndex,
        steps.length,
        isCompleting ? new Date() : nextCompletedAt === null ? null : existing.completedAt
      ),
      scheduleConfirmed: isCompleting ? true : parsed.data.scheduleConfirmed,
      completedAt: nextCompletedAt,
      summarySentence: isCompleting
        ? parsed.data.summarySentence || null
        : parsed.data.summarySentence === ""
        ? null
        : parsed.data.summarySentence,
      actionRequired: isCompleting ? false : parsed.data.actionRequired,
      actionTitle:
        isCompleting || parsed.data.actionTitle === ""
          ? null
          : parsed.data.actionTitle,
      actionDescription:
        isCompleting || parsed.data.actionDescription === ""
          ? null
          : parsed.data.actionDescription,
      actionCtaLabel:
        isCompleting || parsed.data.actionCtaLabel === ""
          ? null
          : parsed.data.actionCtaLabel,
      actionCtaUrl:
        isCompleting || parsed.data.actionCtaUrl === ""
          ? null
          : parsed.data.actionCtaUrl,
      dueDate:
        parsed.data.dueDate === ""
          ? null
          : parsed.data.dueDate
          ? new Date(parsed.data.dueDate)
          : undefined,
    },
  });

  if (isCompleting) {
    const link = parsed.data.finalUrl?.trim() || existing.finalUrl || null;
    await prisma.projectUpdate.create({
      data: {
        projectId: existing.id,
        authorId: user.id,
        authorName: user.name,
        body: link
          ? "Website Anda sudah tayang. Silakan buka tautan proyek final di bawah."
          : "Website Anda sudah tayang.",
        attachmentUrl: link,
        attachmentName: link ? "Buka website" : null,
        isInternal: false,
      },
    });
  }

  await recalculateProjectProgress(existing.id);
  const project = await loadSerializedProject(existing.id, true);
  return NextResponse.json({ project });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  await prisma.clientProject.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
