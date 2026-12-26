import { NextResponse } from "next/server";
import { extractClientIp, logTraffic } from "@/src/lib/security";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { path?: string };
    const path = typeof body.path === "string" ? body.path : "/";
    await logTraffic({
      path,
      method: "VIEW",
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
