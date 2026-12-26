import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { generateCode } from "@/src/lib/format";
import {
  createMidtransQrisCharge,
  isMidtransConfigured,
} from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { checkoutPaySchema } from "@/src/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ session: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  if (!isMidtransConfigured()) {
    return NextResponse.json(
      {
        error:
          "MIDTRANS_SERVER_KEY belum dikonfigurasi di .env.local. Silakan isi kunci Midtrans Production untuk mengaktifkan pembayaran QRIS.",
      },
      { status: 503 }
    );
  }

  const { session: sessionToken } = await context.params;
  const checkout = await prisma.checkoutSession.findUnique({
    where: { sessionToken },
    include: { product: true, pricingTier: true },
  });

  if (!checkout) {
    return NextResponse.json(
      { error: "Sesi checkout tidak ditemukan." },
      { status: 404 }
    );
  }
  if (checkout.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse();
  }
  if (checkout.status === "PAID") {
    return NextResponse.json(
      { error: "Sesi checkout ini sudah lunas." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = checkoutPaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Jika QRIS sudah dibuat dan masih menunggu bayar untuk item yang sama, kembalikan saja QRIS yang aktif
    if (
      checkout.status === "WAITING_PAYMENT" &&
      checkout.qrisUrl &&
      checkout.orderId
    ) {
      const existingOrder = await prisma.order.findUnique({
        where: { id: checkout.orderId },
      });
      return NextResponse.json({
        qrisUrl: checkout.qrisUrl,
        qrisString: checkout.qrisString,
        midtransOrderId: checkout.midtransOrderId,
        order: existingOrder,
        totalAmount: checkout.totalAmount,
      });
    }

    let baseAmount = 0;
    let addonsAmount = 0;
    let selectedAddonsSnapshot: Array<{
      id: string;
      name: string;
      priceNumber: number;
    }> = [];
    let itemTitle = "";
    let itemCategory = "";
    let contactName = user.name;
    let contactEmail = user.email;
    let contactWhatsapp = user.phone || "";
    let websiteName: string | null = null;
    let projectDescription: string | null = null;

    if (checkout.itemType === "DIGITAL_PRODUCT") {
      if (!checkout.product) {
        return NextResponse.json(
          { error: "Produk tidak tersedia." },
          { status: 404 }
        );
      }

      baseAmount = checkout.product.priceNumber;
      itemTitle = checkout.product.name;
      itemCategory = checkout.product.category;

      const requestedIds = Array.isArray(input.selectedAddonIds)
        ? input.selectedAddonIds
        : [];
      if (requestedIds.length > 0) {
        const validAddons = await prisma.productAddon.findMany({
          where: {
            id: { in: requestedIds },
            isActive: true,
            OR: [{ productId: checkout.product.id }, { productId: null }],
          },
        });
        selectedAddonsSnapshot = validAddons.map((a) => ({
          id: a.id,
          name: a.name,
          priceNumber: a.priceNumber,
        }));
        addonsAmount = validAddons.reduce((sum, a) => sum + a.priceNumber, 0);
      }
    } else {
      // WEB_SERVICE
      if (!checkout.pricingTier) {
        return NextResponse.json(
          { error: "Paket jasa website tidak tersedia." },
          { status: 404 }
        );
      }
      if (!input.websiteName?.trim()) {
        return NextResponse.json(
          { error: "Nama website wajib diisi (bukan domain)." },
          { status: 400 }
        );
      }
      if (!input.projectDescription?.trim() || input.projectDescription.trim().length < 10) {
        return NextResponse.json(
          { error: "Jelaskan detail proyek website Anda (minimal 10 karakter)." },
          { status: 400 }
        );
      }
      if (!input.contactWhatsapp?.trim() || input.contactWhatsapp.trim().length < 9) {
        return NextResponse.json(
          { error: "Nomor WhatsApp aktif wajib diisi." },
          { status: 400 }
        );
      }

      baseAmount = checkout.pricingTier.checkoutPrice;
      itemTitle = `${checkout.pricingTier.name} — ${input.websiteName.trim()}`;
      itemCategory = "Jasa Website";
      contactName = input.contactName?.trim() || user.name;
      contactEmail = input.contactEmail?.trim().toLowerCase() || user.email;
      contactWhatsapp = input.contactWhatsapp.trim();
      websiteName = input.websiteName.trim();
      projectDescription = input.projectDescription.trim();
    }

    const totalAmount = baseAmount + addonsAmount;
    const invoiceNumber = generateCode("INV-CW");
    const midtransOrderId = `${invoiceNumber}-${Date.now().toString().slice(-4)}`;

    const charge = await createMidtransQrisCharge({
      orderId: midtransOrderId,
      grossAmount: totalAmount,
      itemId: checkout.itemSlug,
      itemName: itemTitle,
      customerName: contactName,
      customerEmail: contactEmail,
      customerPhone: contactWhatsapp || undefined,
      expiryMinutes: 30,
    });

    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          invoiceNumber,
          userId: user.id,
          productId: checkout.productId,
          pricingTierId: checkout.pricingTierId,
          checkoutSessionId: checkout.id,
          itemTitle,
          itemCategory,
          customerName: contactName,
          customerEmail: contactEmail,
          customerPhone: contactWhatsapp || null,
          baseAmount,
          addonsAmount,
          amount: totalAmount,
          selectedAddons: selectedAddonsSnapshot,
          paymentMethod: "QRIS",
          status: "PENDING",
          midtransOrderId,
          midtransTransactionId: charge.transactionId || null,
          midtransStatus: charge.transactionStatus,
          qrisUrl: charge.qrisUrl,
          websiteName,
          projectDescription,
          notes:
            checkout.itemType === "WEB_SERVICE"
              ? `Nama Website: ${websiteName}\n${projectDescription}`
              : selectedAddonsSnapshot.length > 0
              ? `Add-on: ${selectedAddonsSnapshot.map((a) => a.name).join(", ")}`
              : null,
        },
      });

      await tx.checkoutSession.update({
        where: { id: checkout.id },
        data: {
          selectedAddonIds: selectedAddonsSnapshot.map((a) => a.id),
          baseAmount,
          addonsAmount,
          totalAmount,
          contactName,
          contactEmail,
          contactWhatsapp: contactWhatsapp || null,
          websiteName,
          projectDescription,
          midtransOrderId,
          midtransTransactionId: charge.transactionId || null,
          qrisUrl: charge.qrisUrl,
          qrisString: charge.qrString,
          status: "WAITING_PAYMENT",
          orderId: createdOrder.id,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });

      return createdOrder;
    });

    return NextResponse.json({
      qrisUrl: charge.qrisUrl,
      qrisString: charge.qrString,
      midtransOrderId,
      order,
      totalAmount,
    });
  } catch (err) {
    console.error("Midtrans checkout pay error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat tagihan QRIS Midtrans.",
      },
      { status: 502 }
    );
  }
}
