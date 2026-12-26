import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { projectUpdateCreateSchema } from "@/src/lib/validation";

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
  const parsed = projectUpdateCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Update tidak valid." },
      { status: 400 }
    );
  }

  const update = await prisma.projectUpdate.create({
    data: {
      projectId: id,
      authorId: user.id,
      authorName: user.name,
      body: parsed.data.body,
      attachmentUrl: parsed.data.attachmentUrl || null,
      attachmentName: parsed.data.attachmentName || null,
      isInternal: parsed.data.isInternal,
    },
  });

  if (!parsed.data.isInternal) {
    await prisma.clientProject.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  }

  return NextResponse.json({ update }, { status: 201 });
}
