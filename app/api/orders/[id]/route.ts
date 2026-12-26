import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { z } from "zod";

const updateOrderSchema = z.object({
  status: z.enum(["PENDING", "PAID", "EXPIRED", "CANCELLED"]).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const order = await prisma.order.findFirst({
    where: { OR: [{ id }, { invoiceNumber: id }] },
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
      project: {
        select: { id: true, code: true, title: true, statusLabel: true, progress: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "Faktur / pesanan tidak ditemukan." },
      { status: 404 }
    );
  }

  const isOwner =
    order.userId === user.id || order.customerEmail === user.email;
  if (!isOwner && user.role !== "ADMIN") {
    return forbiddenResponse("Anda tidak memiliki akses ke faktur ini.");
  }

  // Jangan kirim link source code jika belum LUNAS
  const safeOrder = {
    ...order,
    product: order.product
      ? {
          ...order.product,
          sourceUrl:
            order.status === "PAID" || user.role === "ADMIN"
              ? order.product.sourceUrl || order.product.downloadUrl
              : null,
          downloadUrl:
            order.status === "PAID" || user.role === "ADMIN"
              ? order.product.downloadUrl || order.product.sourceUrl
              : null,
          installTutorial:
            order.status === "PAID" || user.role === "ADMIN"
              ? order.product.installTutorial
              : null,
        }
      : null,
  };

  return NextResponse.json({ order: safeOrder });
}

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
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pembaruan pesanan tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        status: parsed.data.status,
        notes: parsed.data.notes,
        paidAt:
          parsed.data.status === "PAID"
            ? new Date()
            : parsed.data.status
            ? null
            : undefined,
      },
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan." },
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
  try {
    await prisma.order.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus transaksi." },
      { status: 404 }
    );
  }
}
