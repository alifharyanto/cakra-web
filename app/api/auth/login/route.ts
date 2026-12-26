import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSession,
  databaseUnavailableResponse,
  serializeUser,
  verifyPassword,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { extractClientIp, generateClientCode } from "@/src/lib/security";
import { loginSchema } from "@/src/lib/validation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseUnavailableResponse();
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { password } = parsed.data;

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "Email atau password tidak sesuai." },
        { status: 401 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error:
            "Akun ini dibuat menggunakan Google Sign-In. Silakan masuk dengan tombol Google.",
        },
        { status: 400 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Email atau password tidak sesuai." },
        { status: 401 }
      );
    }

    if (!user.clientCode) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { clientCode: generateClientCode() },
      });
    }

    const ipAddress = extractClientIp(request);
    const { rawToken, expiresAt } = await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ipAddress,
    });

    const response = NextResponse.json({ user: serializeUser(user) });
    attachSessionCookie(response, rawToken, expiresAt);
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Gagal memproses login. Periksa koneksi database TiDB." },
      { status: 500 }
    );
  }
}
