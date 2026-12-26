import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { recalculateProjectProgress } from "@/src/lib/project-progress";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { projectTaskCreateSchema } from "@/src/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  const project = await prisma.clientProject.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json(
      { error: "Proyek tidak ditemukan." },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = projectTaskCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 }
    );
  }

  const count = await prisma.projectTask.count({
    where: { projectId: id, stage: parsed.data.stage },
  });

  const task = await prisma.projectTask.create({
    data: {
      projectId: id,
      stage: parsed.data.stage,
      title: parsed.data.title,
      isCompleted: false,
      sortOrder: count,
    },
  });

  const summary = await recalculateProjectProgress(id);
  return NextResponse.json({ task, progress: summary?.progress ?? 0 }, { status: 201 });
}
