import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSession,
  databaseUnavailableResponse,
  hashPassword,
  serializeUser,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { extractClientIp, generateClientCode } from "@/src/lib/security";
import { registerSchema } from "@/src/lib/validation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseUnavailableResponse();
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const { name, phone, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.authProvider === "GOOGLE"
              ? "Email ini sudah terdaftar melalui Google. Silakan masuk dengan Google lalu atur password di menu Keamanan Akun."
              : "Email sudah terdaftar. Silakan masuk menggunakan akun Anda.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const ipAddress = extractClientIp(request);
    const user = await prisma.user.create({
      data: {
        clientCode: generateClientCode(),
        name,
        email,
        phone,
        passwordHash,
        role: "USER",
        authProvider: "LOCAL",
        profileCompleted: true,
        lastLoginAt: new Date(),
        lastIpAddress: ipAddress,
      },
    });

    await prisma.order.updateMany({
      where: { customerEmail: email, userId: null },
      data: { userId: user.id },
    });

    const { rawToken, expiresAt } = await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ipAddress,
    });

    const response = NextResponse.json(
      { user: serializeUser(user) },
      { status: 201 }
    );
    attachSessionCookie(response, rawToken, expiresAt);
    return response;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
