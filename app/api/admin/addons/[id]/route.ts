import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { productAddonSchema } from "@/src/lib/validation";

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
  const parsed = productAddonSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data add-on tidak valid." },
      { status: 400 }
    );
  }

  const addon = await prisma.productAddon.update({
    where: { id },
    data: {
      productId:
        parsed.data.productId === ""
          ? null
          : parsed.data.productId !== undefined
          ? parsed.data.productId
          : undefined,
      name: parsed.data.name,
      description:
        parsed.data.description === "" ? null : parsed.data.description,
      priceNumber: parsed.data.priceNumber,
      isActive: parsed.data.isActive,
      sortOrder: parsed.data.sortOrder,
    },
  });

  return NextResponse.json({ addon });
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
  await prisma.productAddon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
