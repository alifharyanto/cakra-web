import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { formatRupiah } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get("userId");
  const targetUserId =
    user.role === "ADMIN" && requestedUserId ? requestedUserId : user.id;

  const [orders, products, tiers] = await Promise.all([
    prisma.order.findMany({
      where: { userId: targetUserId },
      include: {
        product: { select: { slug: true, imageUrl: true, category: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.digitalProduct.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        slug: true,
        name: true,
        category: true,
        priceLabel: true,
        imageUrl: true,
      },
    }),
    prisma.pricingTier.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        slug: true,
        name: true,
        target: true,
        priceLabel: true,
      },
    }),
  ]);

  return NextResponse.json({
    purchased: orders.map((o) => ({
      kind: "ORDER" as const,
      slug: o.product?.slug || o.invoiceNumber,
      title: o.itemTitle,
      category: `${o.itemCategory} · ${o.status === "PAID" ? "Lunas" : o.status}`,
      priceLabel: formatRupiah(o.amount),
      imageUrl: o.product?.imageUrl || null,
      href: `/transaksi/client/${o.invoiceNumber}`,
    })),
    products: products.map((p) => ({
      kind: "DIGITAL" as const,
      slug: p.slug,
      title: p.name,
      category: p.category,
      priceLabel: p.priceLabel,
      imageUrl: p.imageUrl,
      href: `/produk-digital/${p.slug}`,
    })),
    services: tiers.map((t) => ({
      kind: "SERVICE" as const,
      slug: t.slug,
      title: `Jasa Website — ${t.name}`,
      category: t.target,
      priceLabel: t.priceLabel,
      imageUrl: null,
      href: `/#harga`,
    })),
  });
}
