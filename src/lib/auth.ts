import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "./prisma";
import type { UserRole, AuthProvider } from "@prisma/client";

export const SESSION_COOKIE_NAME = "cakra_session";
export const OAUTH_STATE_COOKIE = "cakra_oauth_state";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 hari

export interface SessionUser {
  id: string;
  clientCode: string | null;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatarUrl: string | null;
  authProvider: AuthProvider;
  profileCompleted: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

function hashToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET || "cakraweb-dev-fallback-secret";
  return crypto
    .createHash("sha256")
    .update(`${rawToken}:${secret}`)
    .digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function serializeUser(user: {
  id: string;
  clientCode: string | null;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatarUrl: string | null;
  authProvider: AuthProvider;
  profileCompleted: boolean;
  passwordHash: string | null;
  googleId: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}): SessionUser {
  // Catatan keamanan: adminTag dan lastIpAddress tidak pernah dikirim ke client session.
  return {
    id: user.id,
    clientCode: user.clientCode,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    profileCompleted: user.profileCompleted,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const sessionToken = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.session.create({
      data: {
        sessionToken,
        userId,
        expiresAt,
        userAgent: meta?.userAgent?.slice(0, 250) ?? null,
        ipAddress: meta?.ipAddress?.slice(0, 60) ?? null,
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        lastLoginAt: new Date(),
        lastIpAddress: meta?.ipAddress?.slice(0, 64) ?? undefined,
      },
    }),
  ]);

  return { rawToken, expiresAt };
}

export function attachSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date
): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return;
    await prisma.session.deleteMany({
      where: { sessionToken: hashToken(rawToken) },
    });
  } catch {
    // Abaikan jika DB belum aktif
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  if (!isDatabaseConfigured()) return null;

  try {
    const session = await prisma.session.findUnique({
      where: { sessionToken: hashToken(rawToken) },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) {
      return null;
    }

    return serializeUser(session.user);
  } catch {
    return null;
  }
}

export function unauthorizedResponse(message = "Silakan masuk terlebih dahulu.") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = "Akses ditolak. Khusus administrator.") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function databaseUnavailableResponse() {
  return NextResponse.json(
    {
      error:
        "Database TiDB belum terhubung. Periksa DATABASE_URL di .env / .env.local lalu jalankan npm run db:push.",
    },
    { status: 503 }
  );
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function getAppBaseUrl(requestUrl?: string): string {
  if (process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return process.env.NEXT_PUBLIC_APP_URL.trim().replace(/\/+$/, "");
  }
  if (requestUrl) {
    return new URL(requestUrl).origin;
  }
  return "http://localhost:3000";
}
