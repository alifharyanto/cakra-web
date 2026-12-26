import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  serializeUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { profileUpdateSchema } from "@/src/lib/validation";

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const sessionUser = await getSessionUser();
  if (!sessionUser) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    if (email !== sessionUser.email) {
      const taken = await prisma.user.findUnique({ where: { email } });
      if (taken && taken.id !== sessionUser.id) {
        return NextResponse.json(
          { error: "Email tersebut sudah dipakai akun lain." },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: sessionUser.id },
      data: {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        emailVerified: email === sessionUser.email ? undefined : null,
        profileCompleted: true,
      },
    });

    return NextResponse.json({ user: serializeUser(updated) });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui profil." },
      { status: 500 }
    );
  }
}
