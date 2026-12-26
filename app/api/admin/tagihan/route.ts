import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { generateCode } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { generateTagihanCode } from "@/src/lib/tagihan";
import { z } from "zod";

const createTagihanSchema = z.object({
  recipientName: z.string().trim().max(160).optional().or(z.literal("")),
  userId: z.string().trim().max(64).optional().or(z.literal("")),
  details: z.string().trim().min(3, "Detail tagihan wajib diisi.").max(4000),
  amount: z.coerce
    .number()
    .int("Nominal harus bilangan bulat.")
    .min(1000, "Nominal minimal Rp 1.000."),
});

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const admin = await getSessionUser();
  if (!admin) return unauthorizedResponse();
  if (admin.role !== "ADMIN") return forbiddenResponse();

  const invoices = await prisma.customInvoice.findMany({
    include: {
      user: { select: { id: true, clientCode: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ invoices });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const admin = await getSessionUser();
  if (!admin) return unauthorizedResponse();
  if (admin.role !== "ADMIN") return forbiddenResponse();

  try {
    const body = await request.json();
    const parsed = createTagihanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tagihan tidak valid." },
        { status: 400 }
      );
    }

    let linkedUserId: string | null = null;
    if (parsed.data.userId) {
      const exists = await prisma.user.findUnique({
        where: { id: parsed.data.userId },
        select: { id: true },
      });
      if (!exists) {
        return NextResponse.json(
          { error: "Akun klien yang dipilih tidak ditemukan." },
          { status: 404 }
        );
      }
      linkedUserId = exists.id;
    }

    const invoice = await prisma.customInvoice.create({
      data: {
        code: generateTagihanCode(15),
        invoiceNumber: generateCode("INV-TGH"),
        userId: linkedUserId,
        recipientName: parsed.data.recipientName?.trim() || null,
        details: parsed.data.details.trim(),
        amount: parsed.data.amount,
        status: "PENDING",
      },
      include: {
        user: { select: { id: true, clientCode: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    console.error("Create tagihan error:", err);
    return NextResponse.json(
      { error: "Gagal membuat tagihan." },
      { status: 500 }
    );
  }
}
