import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DB unavailable" }, { status: 503 });
  }

  const { slug } = await context.params;
  const product = await prisma.digitalProduct.findFirst({
    where: { OR: [{ slug }, { id: slug }], isActive: true },
  });

  if (!product) {
    return NextResponse.json(
      { error: "Produk tidak ditemukan." },
      { status: 404 }
    );
  }

  const addons = await prisma.productAddon.findMany({
    where: {
      isActive: true,
      OR: [{ productId: product.id }, { productId: null }],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({
    product: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      category: product.category,
      priceNumber: product.priceNumber,
      priceLabel: product.priceLabel,
      summary: product.summary,
      description: product.description || product.summary,
      imageUrl: product.imageUrl,
      imageAlt: product.imageAlt,
      demoUrl: product.demoUrl,
      sourceType: product.sourceType,
      includes: Array.isArray(product.includes) ? product.includes : [],
    },
    addons,
  });
}
