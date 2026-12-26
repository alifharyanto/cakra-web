import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { productAddonSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const addons = await prisma.productAddon.findMany({
    include: { product: { select: { id: true, name: true, slug: true } } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ addons });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = productAddonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data add-on tidak valid." },
      { status: 400 }
    );
  }

  const addon = await prisma.productAddon.create({
    data: {
      productId: parsed.data.productId || null,
      name: parsed.data.name,
      description: parsed.data.description || null,
      priceNumber: parsed.data.priceNumber,
      isActive: parsed.data.isActive,
      sortOrder: parsed.data.sortOrder,
    },
    include: { product: { select: { id: true, name: true, slug: true } } },
  });

  return NextResponse.json({ addon }, { status: 201 });
}
