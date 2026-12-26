import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { formatRupiah, slugify } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { buildInstallTutorialTemplate } from "@/src/lib/tutorials";
import { productSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const products = await prisma.digitalProduct.findMany({
    include: {
      addons: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  try {
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const baseSlug = slugify(data.slug || data.name);
    const exists = await prisma.digitalProduct.findUnique({
      where: { slug: baseSlug },
    });
    const slug = exists
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const finalSourceUrl = data.sourceUrl || data.downloadUrl || null;
    const finalTutorial =
      data.installTutorial?.trim() ||
      buildInstallTutorialTemplate(data.sourceType, data.name, finalSourceUrl);

    const product = await prisma.digitalProduct.create({
      data: {
        slug,
        name: data.name,
        category: data.category,
        priceNumber: data.priceNumber,
        priceLabel: data.priceLabel || formatRupiah(data.priceNumber),
        summary: data.summary,
        description: data.description || data.summary,
        imageUrl: data.imageUrl,
        imageAlt: data.imageAlt,
        demoUrl: data.demoUrl,
        downloadUrl: finalSourceUrl,
        sourceType: data.sourceType,
        sourceUrl: finalSourceUrl,
        installTutorial: finalTutorial,
        includes: data.includes,
        isFeatured: data.isFeatured,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan produk digital." },
      { status: 500 }
    );
  }
}
