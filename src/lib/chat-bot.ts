import { prisma } from "./prisma";
import { WHATSAPP_NUMBER } from "@/src/data/cakraweb";

const AUTO_REPLY_DELAY_MS = 10 * 60 * 1000; // 10 menit

export async function checkAndSendAutoReply(conversationId: string) {
  const conv = await prisma.chatConversation.findUnique({
    where: { id: conversationId },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!conv) return;
  const lastMsg = conv.messages[0];
  if (!lastMsg) return;

  // Hanya kirim auto-reply jika pesan terakhir berasal dari USER, sudah > 10 menit, dan belum pernah dibalas bot untuk pesan itu
  if (lastMsg.senderRole !== "USER") return;
  if (conv.autoReplySentForMsgId === lastMsg.id) return;

  const elapsed = Date.now() - lastMsg.createdAt.getTime();
  if (elapsed < AUTO_REPLY_DELAY_MS) return;

  const waSetting = await prisma.siteSetting.findUnique({
    where: { key: "whatsapp_number" },
  });
  const waNum = (
    waSetting?.value ||
    process.env.NEXT_PUBLIC_WA_NUMBER ||
    WHATSAPP_NUMBER
  ).replace(/\D/g, "");

  const botText = [
    "Halo! Mohon maaf atas keterlambatan respons — sepertinya sudah lebih dari 10 menit tim admin kami belum membalas pesan Anda.",
    "Agar kebutuhan Anda segera tertangani lebih cepat, silakan hubungi kami langsung melalui WhatsApp:",
    `https://wa.me/${waNum}`,
    "",
    "Pesan Anda di sini tetap tersimpan dan admin kami akan segera menindaklanjuti begitu kembali online. Terima kasih atas kesabarannya!",
  ].join("\n");

  await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        conversationId: conv.id,
        senderId: null,
        senderRole: "BOT",
        senderName: "Asisten CakraWeb",
        message: botText,
      },
    }),
    prisma.chatConversation.update({
      where: { id: conv.id },
      data: {
        autoReplySentForMsgId: lastMsg.id,
        lastMessageAt: new Date(),
        lastMessagePreview: botText.slice(0, 200),
        lastSenderRole: "BOT",
        unreadForUser: { increment: 1 },
      },
    }),
  ]);
}
