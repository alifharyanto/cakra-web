import { NextResponse } from "next/server";
import { clearSessionCookie, revokeCurrentSession } from "@/src/lib/auth";

export async function POST() {
  await revokeCurrentSession();
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
