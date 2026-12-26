import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isMidtransConfigured } from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ session: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { session: sessionToken } = await context.params;
  const checkout = await prisma.checkoutSession.findUnique({
    where: { sessionToken },
    include: {
      product: true,
      pricingTier: true,
    },
  });

  if (!checkout) {
    return NextResponse.json(
      { error: "Sesi checkout tidak ditemukan atau sudah kedaluwarsa." },
      { status: 404 }
    );
  }

  if (checkout.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse("Sesi checkout ini bukan milik akun Anda.");
  }

  // Ambil add-on khusus produk + add-on global (productId: null)
  const addons =
    checkout.itemType === "DIGITAL_PRODUCT" && checkout.productId
      ? await prisma.productAddon.findMany({
          where: {
            isActive: true,
            OR: [{ productId: checkout.productId }, { productId: null }],
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        })
      : [];

  let orderInvoiceNumber: string | null = null;
  if (checkout.orderId) {
    const ord = await prisma.order.findUnique({
      where: { id: checkout.orderId },
      select: { invoiceNumber: true },
    });
    orderInvoiceNumber = ord?.invoiceNumber ?? null;
  }

  return NextResponse.json({
    checkout: {
      id: checkout.id,
      sessionToken: checkout.sessionToken,
      itemType: checkout.itemType,
      itemSlug: checkout.itemSlug,
      baseAmount: checkout.baseAmount,
      addonsAmount: checkout.addonsAmount,
      totalAmount: checkout.totalAmount,
      selectedAddonIds: Array.isArray(checkout.selectedAddonIds)
        ? checkout.selectedAddonIds
        : [],
      websiteName: checkout.websiteName,
      projectDescription: checkout.projectDescription,
      contactName: checkout.contactName || user.name,
      contactEmail: checkout.contactEmail || user.email,
      contactWhatsapp: checkout.contactWhatsapp || user.phone || "",
      qrisUrl: checkout.qrisUrl,
      qrisString: checkout.qrisString,
      status: checkout.status,
      midtransOrderId: checkout.midtransOrderId,
      orderId: checkout.orderId,
      orderInvoiceNumber,
      expiresAt: checkout.expiresAt.toISOString(),
    },
    product: checkout.product
      ? {
          id: checkout.product.id,
          slug: checkout.product.slug,
          name: checkout.product.name,
          category: checkout.product.category,
          priceNumber: checkout.product.priceNumber,
          priceLabel: checkout.product.priceLabel,
          summary: checkout.product.summary,
          description: checkout.product.description,
          imageUrl: checkout.product.imageUrl,
          imageAlt: checkout.product.imageAlt,
          sourceType: checkout.product.sourceType,
          includes: Array.isArray(checkout.product.includes)
            ? checkout.product.includes
            : [],
        }
      : null,
    addons,
    pricingTier: checkout.pricingTier
      ? {
          id: checkout.pricingTier.id,
          slug: checkout.pricingTier.slug,
          name: checkout.pricingTier.name,
          target: checkout.pricingTier.target,
          priceLabel: checkout.pricingTier.priceLabel,
          checkoutPrice: checkout.pricingTier.checkoutPrice,
          checkoutLabel: checkout.pricingTier.checkoutLabel,
          periodNote: checkout.pricingTier.periodNote,
          description: checkout.pricingTier.description,
          features: Array.isArray(checkout.pricingTier.features)
            ? checkout.pricingTier.features
            : [],
        }
      : null,
    midtransReady: isMidtransConfigured(),
    user: {
      name: user.name,
      email: user.email,
      phone: user.phone,
    },
  });
}
