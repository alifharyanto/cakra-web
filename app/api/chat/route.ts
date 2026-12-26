import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { checkAndSendAutoReply } from "@/src/lib/chat-bot";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { chatMessageSchema } from "@/src/lib/validation";

async function ensureConversation(userId: string) {
  let conv = await prisma.chatConversation.findUnique({
    where: { userId },
  });
  if (!conv) {
    conv = await prisma.chatConversation.create({
      data: {
        userId,
        lastMessagePreview: "Percakapan CS Langsung dimulai",
        lastSenderRole: "ADMIN",
        unreadForUser: 0,
        unreadForAdmin: 0,
        messages: {
          create: {
            senderRole: "ADMIN",
            senderName: "CS CakraWeb",
            message:
              "Halo! Selamat datang di CS Langsung CakraWeb. Silakan langsung ketik pertanyaan atau kendala Anda di sini tanpa perlu membuat tiket.",
          },
        },
      },
    });
  }
  return conv;
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const markRead = searchParams.get("markRead") === "true";

  const conv = await ensureConversation(user.id);
  await checkAndSendAutoReply(conv.id);

  if (markRead && conv.unreadForUser > 0) {
    await prisma.chatConversation.update({
      where: { id: conv.id },
      data: { unreadForUser: 0 },
    });
  }

  const full = await prisma.chatConversation.findUnique({
    where: { id: conv.id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  return NextResponse.json({
    conversation: {
      id: full?.id,
      unreadForUser: markRead ? 0 : full?.unreadForUser ?? 0,
      lastMessageAt: full?.lastMessageAt,
    },
    messages: full?.messages ?? [],
  });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Pesan kosong." },
        { status: 400 }
      );
    }

    const conv = await ensureConversation(user.id);
    const [msg] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          conversationId: conv.id,
          senderId: user.id,
          senderRole: "USER",
          senderName: user.name,
          message: parsed.data.message,
        },
      }),
      prisma.chatConversation.update({
        where: { id: conv.id },
        data: {
          lastMessageAt: new Date(),
          lastMessagePreview: parsed.data.message.slice(0, 200),
          lastSenderRole: "USER",
          unreadForAdmin: { increment: 1 },
          unreadForUser: 0,
        },
      }),
    ]);

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    console.error("Chat send error:", err);
    return NextResponse.json(
      { error: "Gagal mengirim pesan ke CS." },
      { status: 500 }
    );
  }
}
