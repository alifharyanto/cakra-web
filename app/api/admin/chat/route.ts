import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { checkAndSendAutoReply } from "@/src/lib/chat-bot";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const list = await prisma.chatConversation.findMany({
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
        },
      },
    },
    orderBy: { lastMessageAt: "desc" },
  });

  // Trigger pemeriksaan auto-reply 10 menit untuk percakapan aktif
  for (const conv of list) {
    if (conv.lastSenderRole === "USER" && !conv.autoReplySentForMsgId) {
      await checkAndSendAutoReply(conv.id).catch(() => {});
    }
  }

  const refreshed = await prisma.chatConversation.findMany({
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
        },
      },
    },
    orderBy: { lastMessageAt: "desc" },
  });

  return NextResponse.json({ conversations: refreshed });
}
