import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { generateCode } from "@/src/lib/format";
import { getBusinessProfile } from "@/src/lib/business";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { z } from "zod";

const TICKET_IDLE_MS = 15 * 60 * 1000; // 15 menit tanpa interaksi → sesi tiket kadaluarsa

const productRefSchema = z
  .object({
    kind: z.enum(["DIGITAL", "SERVICE", "ORDER"]),
    slug: z.string().optional(),
    title: z.string().min(1).max(220),
    category: z.string().max(120),
    priceLabel: z.string().max(100),
    imageUrl: z.string().nullable().optional(),
    href: z.string().max(300),
  })
  .nullable()
  .optional();

const createTicketSchema = z.object({
  subject: z.string().trim().max(200).optional().default(""),
  category: z.enum(["GENERAL", "BILLING", "TECHNICAL", "CUSTOM"]).default("GENERAL"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  message: z.string().trim().max(3000).optional().default(""),
  attachmentUrl: z.string().trim().max(512).optional().nullable(),
  attachmentType: z.enum(["IMAGE", "FILE", "PRODUCT"]).optional().nullable(),
  attachmentName: z.string().trim().max(255).optional().nullable(),
  productRef: productRefSchema,
});

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");
  const isAdminScope = scope === "admin" && user.role === "ADMIN";
  const statusFilter = searchParams.get("status") || "all"; // all | active | ended
  const rangeFilter = searchParams.get("range") || "all"; // all | today | 7d | 30d
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const where: Record<string, unknown> = isAdminScope ? {} : { userId: user.id };

  const createdFilter: Record<string, Date> = {};
  const nowDate = new Date();
  if (rangeFilter === "today") {
    const start = new Date(nowDate);
    start.setHours(0, 0, 0, 0);
    createdFilter.gte = start;
  } else if (rangeFilter === "7d") {
    createdFilter.gte = new Date(nowDate.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (rangeFilter === "30d") {
    createdFilter.gte = new Date(nowDate.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else {
    if (fromParam) {
      const f = new Date(fromParam);
      if (!Number.isNaN(f.getTime())) createdFilter.gte = f;
    }
    if (toParam) {
      const t = new Date(toParam);
      if (!Number.isNaN(t.getTime())) {
        t.setHours(23, 59, 59, 999);
        createdFilter.lte = t;
      }
    }
  }
  if (Object.keys(createdFilter).length > 0) {
    where.createdAt = createdFilter;
  }

  const tickets = await prisma.supportTicket.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          clientCode: true,
          name: true,
          email: true,
          phone: true,
          ...(isAdminScope ? { adminTag: true } : {}),
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: { select: { messages: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const now = Date.now();
  const enriched = tickets
    .map((t) => {
      const exp =
        t.expiresAt ?? new Date(t.updatedAt.getTime() + TICKET_IDLE_MS);
      const isExpired = now >= exp.getTime() || t.status === "CLOSED";
      return {
        ...t,
        expiresAt: exp.toISOString(),
        isExpired,
      };
    })
    .filter((t) => {
      if (statusFilter === "active") return !t.isExpired;
      if (statusFilter === "ended") return t.isExpired;
      return true;
    });

  return NextResponse.json({ tickets: enriched });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tiket tidak valid." },
        { status: 400 }
      );
    }

    if (
      !parsed.data.message.trim() &&
      !parsed.data.attachmentUrl &&
      !parsed.data.productRef
    ) {
      return NextResponse.json(
        { error: "Tulis pesan, lampirkan file/gambar, atau pilih produk." },
        { status: 400 }
      );
    }

    const now = new Date();

    // Cooldown: tidak bisa buat tiket baru selama masih ada tiket aktif (belum kadaluarsa / belum ditutup)
    const activeExisting = await prisma.supportTicket.findFirst({
      where: {
        userId: user.id,
        status: { not: "CLOSED" },
        expiresAt: { gt: now },
      },
      select: { id: true, ticketNumber: true },
    });
    if (activeExisting) {
      return NextResponse.json(
        {
          error: `Anda masih memiliki tiket aktif (${activeExisting.ticketNumber}). Tunggu sesi berakhir sebelum membuat tiket baru.`,
        },
        { status: 409 }
      );
    }

    const expiresAt = new Date(now.getTime() + TICKET_IDLE_MS);
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(-2);

    const autoSubject =
      parsed.data.subject.trim() ||
      (parsed.data.productRef
        ? `Tanya: ${parsed.data.productRef.title}`.slice(0, 60)
        : parsed.data.message.trim()
        ? parsed.data.message.trim().slice(0, 60)
        : parsed.data.attachmentName
        ? `File: ${parsed.data.attachmentName}`.slice(0, 60)
        : `Chat CS ${dd}/${mm}/${yy}`);

    const resolvedMsgText =
      parsed.data.message.trim() ||
      (parsed.data.productRef
        ? "(Menanyakan produk)"
        : parsed.data.attachmentType === "FILE"
        ? "(Mengirim file)"
        : "(Mengirim gambar)");

    const business = await getBusinessProfile();
    const autoBotText = `Jika pesan belum dibalas selama 10 menit, silakan hubungi kami langsung lewat WhatsApp: https://wa.me/${business.whatsappDigits}`;

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber: generateCode("CS"),
        userId: user.id,
        subject: autoSubject,
        category: parsed.data.category,
        priority: parsed.data.priority,
        status: "IN_PROGRESS",
        unreadForAdmin: 1,
        unreadForUser: 0,
        expiresAt,
        messages: {
          create: [
            {
              senderId: user.id,
              senderRole: user.role,
              senderName: user.name,
              message: resolvedMsgText,
              attachmentUrl: parsed.data.attachmentUrl || null,
              attachmentType:
                parsed.data.attachmentType ||
                (parsed.data.productRef
                  ? "PRODUCT"
                  : parsed.data.attachmentUrl
                  ? "IMAGE"
                  : null),
              attachmentName: parsed.data.attachmentName || null,
              productRef: parsed.data.productRef ?? undefined,
            },
            {
              senderId: null,
              senderRole: "BOT",
              senderName: `Asisten ${business.businessName}`,
              message: autoBotText,
            },
          ],
        },
      },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        user: { select: { id: true, clientCode: true, name: true, email: true, phone: true } },
      },
    });

    return NextResponse.json(
      { ticket: { ...ticket, expiresAt: expiresAt.toISOString(), isExpired: false } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create ticket error:", err);
    return NextResponse.json(
      { error: "Gagal membuat tiket CS." },
      { status: 500 }
    );
  }
}
