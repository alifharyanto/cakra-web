import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { slugify } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { pricingTierSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const tiers = await prisma.pricingTier.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ tiers });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = pricingTierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data paket tidak valid." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const baseSlug = slugify(d.slug || d.name);
  const exists = await prisma.pricingTier.findUnique({ where: { slug: baseSlug } });
  const slug = exists ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const tier = await prisma.pricingTier.create({
    data: {
      slug,
      name: d.name,
      target: d.target,
      priceLabel: d.priceLabel,
      checkoutPrice: d.checkoutPrice,
      checkoutLabel: d.checkoutLabel,
      periodNote: d.periodNote,
      popular: d.popular,
      description: d.description,
      features: d.features,
      ctaLabel: d.ctaLabel,
      isCustomLink: d.isCustomLink,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    },
  });

  return NextResponse.json({ tier }, { status: 201 });
}
