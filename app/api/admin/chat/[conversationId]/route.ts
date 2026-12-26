import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { checkAndSendAutoReply } from "@/src/lib/chat-bot";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { chatMessageSchema } from "@/src/lib/validation";
import { z } from "zod";

const tagSchema = z.object({
  adminTag: z.string().trim().max(80).nullable(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { conversationId } = await context.params;
  const { searchParams } = new URL(request.url);
  const markRead = searchParams.get("markRead") === "true";

  await checkAndSendAutoReply(conversationId).catch(() => {});

  const conv = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    include: {
      user: {
        select: {
          id: true,
          clientCode: true,
          name: true,
          email: true,
          phone: true,
          adminTag: true,
          authProvider: true,
          lastLoginAt: true,
        },
      },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!conv) {
    return NextResponse.json(
      { error: "Percakapan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (markRead && conv.unreadForAdmin > 0) {
    await prisma.chatConversation.update({
      where: { id: conv.id },
      data: { unreadForAdmin: 0 },
    });
  }

  return NextResponse.json({
    conversation: { ...conv, unreadForAdmin: markRead ? 0 : conv.unreadForAdmin },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { conversationId } = await context.params;
  const body = await request.json();
  const parsed = chatMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Pesan kosong." },
      { status: 400 }
    );
  }

  const [msg] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        conversationId,
        senderId: user.id,
        senderRole: "ADMIN",
        senderName: `CS — ${user.name}`,
        message: parsed.data.message,
      },
    }),
    prisma.chatConversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: parsed.data.message.slice(0, 200),
        lastSenderRole: "ADMIN",
        unreadForUser: { increment: 1 },
        unreadForAdmin: 0,
      },
    }),
  ]);

  return NextResponse.json({ message: msg }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const { conversationId } = await context.params;
  const conv = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    select: { userId: true },
  });
  if (!conv) {
    return NextResponse.json(
      { error: "Percakapan tidak ditemukan." },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = tagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Tag tidak valid." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: conv.userId },
    data: { adminTag: parsed.data.adminTag || null },
    select: { id: true, adminTag: true },
  });

  return NextResponse.json({ user: updated });
}
