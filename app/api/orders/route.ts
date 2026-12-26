import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { generateCode } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { orderCreateSchema } from "@/src/lib/validation";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");
  const status = searchParams.get("status");

  const where: Record<string, unknown> = {};
  if (scope === "admin" && user.role === "ADMIN") {
    if (status && status !== "ALL") where.status = status;
  } else {
    where.OR = [{ userId: user.id }, { customerEmail: user.email }];
    if (status && status !== "ALL") where.status = status;
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      product: {
        select: {
          slug: true,
          name: true,
          sourceType: true,
          sourceUrl: true,
          downloadUrl: true,
          installTutorial: true,
          imageUrl: true,
        },
      },
      project: { select: { id: true, code: true, statusLabel: true, progress: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const sessionUser = await getSessionUser();
  if (!sessionUser) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let resolvedProductId: string | null = null;
    let resolvedTitle = data.itemTitle ?? "Produk Digital CakraWeb";
    let resolvedCategory = data.itemCategory ?? "Produk Digital";
    let resolvedAmount = data.amount ?? 0;

    if (data.productId || data.productSlug) {
      const product = await prisma.digitalProduct.findFirst({
        where: data.productId
          ? { id: data.productId }
          : { slug: data.productSlug },
      });
      if (!product) {
        return NextResponse.json(
          { error: "Produk tidak ditemukan di database." },
          { status: 404 }
        );
      }
      resolvedProductId = product.id;
      resolvedTitle = product.name;
      resolvedCategory = product.category;
      resolvedAmount = product.priceNumber;
    }

    const order = await prisma.order.create({
      data: {
        invoiceNumber: generateCode("INV-CW"),
        userId: sessionUser.id,
        productId: resolvedProductId,
        itemTitle: resolvedTitle,
        itemCategory: resolvedCategory,
        customerName: sessionUser.name,
        customerEmail: sessionUser.email,
        customerPhone: sessionUser.phone,
        baseAmount: resolvedAmount,
        amount: resolvedAmount,
        paymentMethod: "QRIS",
        status: "PENDING",
        notes: data.notes ?? null,
      },
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: "Gagal membuat pesanan." },
      { status: 500 }
    );
  }
}
