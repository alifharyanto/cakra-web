import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; updateId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id, updateId } = await context.params;
  const existing = await prisma.projectUpdate.findFirst({
    where: { id: updateId, projectId: id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Update tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.projectUpdate.delete({ where: { id: updateId } });
  return NextResponse.json({ ok: true });
}
