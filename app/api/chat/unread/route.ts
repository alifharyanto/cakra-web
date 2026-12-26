import { NextResponse } from "next/server";
import { getSessionUser } from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isDatabaseConfigured()) {
    return NextResponse.json({ unread: 0 });
  }

  try {
    if (user.role === "ADMIN") {
      const agg = await prisma.supportTicket.aggregate({
        _sum: { unreadForAdmin: true },
      });
      return NextResponse.json({ unread: agg._sum.unreadForAdmin ?? 0 });
    }

    const agg = await prisma.supportTicket.aggregate({
      where: { userId: user.id },
      _sum: { unreadForUser: true },
    });
    return NextResponse.json({ unread: agg._sum.unreadForUser ?? 0 });
  } catch {
    return NextResponse.json({ unread: 0 });
  }
}
