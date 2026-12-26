import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { formatRupiah } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { productSchema } from "@/src/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = productSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const resolvedSourceUrl =
      d.sourceUrl !== undefined
        ? d.sourceUrl || null
        : d.downloadUrl !== undefined
        ? d.downloadUrl || null
        : undefined;

    const product = await prisma.digitalProduct.update({
      where: { id },
      data: {
        name: d.name,
        category: d.category,
        priceNumber: d.priceNumber,
        priceLabel:
          d.priceLabel ??
          (d.priceNumber !== undefined ? formatRupiah(d.priceNumber) : undefined),
        summary: d.summary,
        description: d.description === "" ? null : d.description,
        imageUrl: d.imageUrl,
        imageAlt: d.imageAlt,
        demoUrl: d.demoUrl,
        downloadUrl: resolvedSourceUrl,
        sourceType: d.sourceType,
        sourceUrl: resolvedSourceUrl,
        installTutorial: d.installTutorial === "" ? null : d.installTutorial,
        includes: d.includes,
        isFeatured: d.isFeatured,
        isActive: d.isActive,
        sortOrder: d.sortOrder,
      },
    });

    return NextResponse.json({ product });
  } catch (err) {
    console.error("Update product error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui produk." },
      { status: 500 }
    );
  }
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
  await prisma.digitalProduct.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
