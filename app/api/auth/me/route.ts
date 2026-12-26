import { NextResponse } from "next/server";
import { getSessionUser, isGoogleOAuthConfigured } from "@/src/lib/auth";
import { isDatabaseConfigured } from "@/src/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    user,
    googleEnabled: isGoogleOAuthConfigured(),
    dbConfigured: isDatabaseConfigured(),
  });
}
