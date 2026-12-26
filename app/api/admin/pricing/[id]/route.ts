import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { pricingTierSchema } from "@/src/lib/validation";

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
  const parsed = pricingTierSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data paket tidak valid." },
      { status: 400 }
    );
  }

  const tier = await prisma.pricingTier.update({
    where: { id },
    data: {
      name: parsed.data.name,
      target: parsed.data.target,
      priceLabel: parsed.data.priceLabel,
      checkoutPrice: parsed.data.checkoutPrice,
      checkoutLabel: parsed.data.checkoutLabel,
      periodNote: parsed.data.periodNote,
      popular: parsed.data.popular,
      description: parsed.data.description,
      features: parsed.data.features,
      ctaLabel: parsed.data.ctaLabel,
      isCustomLink: parsed.data.isCustomLink,
      isActive: parsed.data.isActive,
      sortOrder: parsed.data.sortOrder,
    },
  });

  return NextResponse.json({ tier });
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
  await prisma.pricingTier.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
