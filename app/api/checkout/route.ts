import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { checkoutCreateSchema } from "@/src/lib/validation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse("Silakan masuk terlebih dahulu sebelum checkout.");

  try {
    const body = await request.json();
    const parsed = checkoutCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data checkout tidak valid." },
        { status: 400 }
      );
    }

    const { itemType, itemSlug } = parsed.data;
    const sessionToken = crypto.randomBytes(18).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 jam

    if (itemType === "DIGITAL_PRODUCT") {
      const product = await prisma.digitalProduct.findFirst({
        where: { OR: [{ slug: itemSlug }, { id: itemSlug }], isActive: true },
      });
      if (!product) {
        return NextResponse.json(
          { error: "Produk digital tidak ditemukan." },
          { status: 404 }
        );
      }

      const session = await prisma.checkoutSession.create({
        data: {
          sessionToken,
          userId: user.id,
          itemType: "DIGITAL_PRODUCT",
          itemSlug: product.slug,
          productId: product.id,
          baseAmount: product.priceNumber,
          addonsAmount: 0,
          totalAmount: product.priceNumber,
          contactName: user.name,
          contactEmail: user.email,
          contactWhatsapp: user.phone,
          status: "DRAFT",
          expiresAt,
        },
      });

      return NextResponse.json(
        {
          sessionToken: session.sessionToken,
          redirectUrl: `/checkout/${session.sessionToken}/${product.slug}`,
        },
        { status: 201 }
      );
    }

    // WEB_SERVICE
    const tier = await prisma.pricingTier.findFirst({
      where: { OR: [{ slug: itemSlug }, { id: itemSlug }], isActive: true },
    });
    if (!tier) {
      return NextResponse.json(
        { error: "Paket jasa website tidak ditemukan." },
        { status: 404 }
      );
    }

    const session = await prisma.checkoutSession.create({
      data: {
        sessionToken,
        userId: user.id,
        itemType: "WEB_SERVICE",
        itemSlug: tier.slug,
        pricingTierId: tier.id,
        baseAmount: tier.checkoutPrice,
        addonsAmount: 0,
        totalAmount: tier.checkoutPrice,
        contactName: user.name,
        contactEmail: user.email,
        contactWhatsapp: user.phone,
        status: "DRAFT",
        expiresAt,
      },
    });

    return NextResponse.json(
      {
        sessionToken: session.sessionToken,
        redirectUrl: `/checkout/${session.sessionToken}/${tier.slug}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create checkout session error:", err);
    return NextResponse.json(
      { error: "Gagal membuat sesi checkout." },
      { status: 500 }
    );
  }
}
