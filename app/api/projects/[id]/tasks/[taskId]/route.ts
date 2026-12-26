import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { recalculateProjectProgress } from "@/src/lib/project-progress";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { projectTaskPatchSchema } from "@/src/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id, taskId } = await context.params;
  const existing = await prisma.projectTask.findFirst({
    where: { id: taskId, projectId: id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Tugas tidak ditemukan." },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = projectTaskPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 }
    );
  }

  const task = await prisma.projectTask.update({
    where: { id: taskId },
    data: {
      title: parsed.data.title,
      stage: parsed.data.stage,
      isCompleted: parsed.data.isCompleted,
      completedAt:
        parsed.data.isCompleted === undefined
          ? undefined
          : parsed.data.isCompleted
          ? new Date()
          : null,
    },
  });

  const summary = await recalculateProjectProgress(id);
  return NextResponse.json({
    task,
    progress: summary?.progress ?? 0,
    statusLabel: summary?.statusLabel ?? null,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id, taskId } = await context.params;
  const existing = await prisma.projectTask.findFirst({
    where: { id: taskId, projectId: id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Tugas tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.projectTask.delete({ where: { id: taskId } });
  const summary = await recalculateProjectProgress(id);
  return NextResponse.json({ ok: true, progress: summary?.progress ?? 0 });
}
