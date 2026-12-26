import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { getBusinessProfile } from "@/src/lib/business";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { z } from "zod";

const TICKET_IDLE_MS = 15 * 60 * 1000; // 15 menit tanpa interaksi → kadaluarsa
const AUTO_REPLY_DELAY_MS = 10 * 60 * 1000;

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

const replySchema = z.object({
  message: z.string().trim().max(3000).optional().default(""),
  attachmentUrl: z.string().trim().max(512).optional().nullable(),
  attachmentType: z.enum(["IMAGE", "FILE", "PRODUCT"]).optional().nullable(),
  attachmentName: z.string().trim().max(255).optional().nullable(),
  productRef: productRefSchema,
});

const patchTicketSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  adminTag: z.string().trim().max(80).nullable().optional(),
});

async function checkTicketAutoReply(ticketId: string) {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!ticket) return;

  const exp =
    ticket.expiresAt ?? new Date(ticket.updatedAt.getTime() + TICKET_IDLE_MS);
  if (Date.now() >= exp.getTime() || ticket.status === "CLOSED") return;

  const last = ticket.messages[0];
  if (!last || last.senderRole !== "USER") return;
  if (ticket.autoReplySentForMsgId === last.id) return;
  if (Date.now() - last.createdAt.getTime() < AUTO_REPLY_DELAY_MS) return;

  const business = await getBusinessProfile();
  const botText = [
    "Mohon maaf atas keterlambatan respons. Sudah lebih dari 10 menit tim admin belum membalas tiket ini.",
    `Untuk respon lebih cepat, silakan hubungi kami langsung via WhatsApp: https://wa.me/${business.whatsappDigits}`,
    "Percakapan di tiket ini tetap tersimpan dan akan segera ditindaklanjuti.",
  ].join("\n");

  await prisma.$transaction([
    prisma.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: null,
        senderRole: "BOT",
        senderName: `Asisten ${business.businessName}`,
        message: botText,
      },
    }),
    prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        autoReplySentForMsgId: last.id,
        unreadForUser: { increment: 1 },
      },
    }),
  ]);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const markRead = searchParams.get("markRead") === "true";

  const pre = await prisma.supportTicket.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!pre) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }
  if (pre.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse();
  }

  await checkTicketAutoReply(id).catch(() => {});

  if (markRead) {
    await prisma.supportTicket.update({
      where: { id },
      data:
        user.role === "ADMIN"
          ? { unreadForAdmin: 0 }
          : { unreadForUser: 0 },
    });
  }

  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          clientCode: true,
          name: true,
          email: true,
          phone: true,
          ...(user.role === "ADMIN" ? { adminTag: true } : {}),
        },
      },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }

  const exp =
    ticket.expiresAt ?? new Date(ticket.updatedAt.getTime() + TICKET_IDLE_MS);
  const isExpired = Date.now() >= exp.getTime() || ticket.status === "CLOSED";

  return NextResponse.json({
    ticket: { ...ticket, expiresAt: exp.toISOString(), isExpired },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }
  if (ticket.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse();
  }

  const exp =
    ticket.expiresAt ?? new Date(ticket.updatedAt.getTime() + TICKET_IDLE_MS);
  if (Date.now() >= exp.getTime() || ticket.status === "CLOSED") {
    return NextResponse.json(
      {
        error:
          "Sesi tiket ini sudah kadaluarsa karena tidak ada interaksi. Silakan buat tiket baru untuk melanjutkan.",
      },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Pesan tidak valid." },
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

  const resolvedMsgText =
    parsed.data.message.trim() ||
    (parsed.data.productRef
      ? "(Menanyakan produk)"
      : parsed.data.attachmentType === "FILE"
      ? "(Mengirim file)"
      : "(Mengirim gambar)");

  const isAdmin = user.role === "ADMIN";
  const [msg] = await prisma.$transaction([
    prisma.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: user.id,
        senderRole: isAdmin ? "ADMIN" : "USER",
        senderName: isAdmin ? `CS ${user.name}` : user.name,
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
    }),
    prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: isAdmin ? "IN_PROGRESS" : ticket.status,
        unreadForUser: isAdmin ? { increment: 1 } : 0,
        unreadForAdmin: isAdmin ? 0 : { increment: 1 },
        expiresAt: new Date(Date.now() + TICKET_IDLE_MS),
      },
    }),
  ]);

  return NextResponse.json({ message: msg }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }
  if (ticket.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse();
  }

  const body = await request.json();
  const parsed = patchTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  if (parsed.data.adminTag !== undefined && user.role === "ADMIN") {
    await prisma.user.update({
      where: { id: ticket.userId },
      data: { adminTag: parsed.data.adminTag || null },
    });
  }

  if (parsed.data.status) {
    if (
      user.role !== "ADMIN" &&
      parsed.data.status !== "CLOSED" &&
      parsed.data.status !== "RESOLVED"
    ) {
      return forbiddenResponse();
    }
    const isReopening =
      parsed.data.status === "IN_PROGRESS" || parsed.data.status === "OPEN";
    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        status: parsed.data.status,
        // Saat admin mengaktifkan kembali sesi ("Sedang Berlangsung"), perpanjang expiresAt agar aktif lagi di kedua sisi
        ...(isReopening
          ? { expiresAt: new Date(Date.now() + TICKET_IDLE_MS) }
          : {}),
      },
    });
    return NextResponse.json({ ticket: updated });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }
  if (ticket.userId !== user.id && user.role !== "ADMIN") {
    return forbiddenResponse("Anda tidak bisa menghapus tiket milik akun lain.");
  }

  await prisma.supportTicket.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
