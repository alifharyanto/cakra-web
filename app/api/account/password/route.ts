import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  hashPassword,
  unauthorizedResponse,
  verifyPassword,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { passwordUpdateSchema } from "@/src/lib/validation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const sessionUser = await getSessionUser();
  if (!sessionUser) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = passwordUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Password tidak valid." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
    });
    if (!dbUser) return unauthorizedResponse();

    // Jika akun sudah punya password lokal, wajib verifikasi password lama
    if (dbUser.passwordHash) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: "Masukkan password saat ini terlebih dahulu." },
          { status: 400 }
        );
      }
      const match = await verifyPassword(
        parsed.data.currentPassword,
        dbUser.passwordHash
      );
      if (!match) {
        return NextResponse.json(
          { error: "Password saat ini tidak sesuai." },
          { status: 400 }
        );
      }
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: newHash,
        authProvider: dbUser.googleId ? "BOTH" : "LOCAL",
      },
    });

    return NextResponse.json({
      ok: true,
      message: dbUser.passwordHash
        ? "Password berhasil diperbarui."
        : "Password lokal berhasil ditambahkan ke akun Google Anda.",
    });
  } catch (err) {
    console.error("Password update error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan password baru." },
      { status: 500 }
    );
  }
}
