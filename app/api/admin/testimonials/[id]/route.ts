import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { testimonialSchema } from "@/src/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  const body = await request.json();
  const parsed = testimonialSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data testimoni tidak valid." },
      { status: 400 }
    );
  }

  const testimonial = await prisma.testimonial.update({
    where: { id },
    data: {
      initials: parsed.data.initials?.toUpperCase(),
      avatarTone: parsed.data.avatarTone,
      name: parsed.data.name,
      roleCompany: parsed.data.roleCompany,
      quote: parsed.data.quote,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json({ testimonial });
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
  await prisma.testimonial.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
