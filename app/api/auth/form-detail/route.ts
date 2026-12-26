import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  serializeUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { generateClientCode } from "@/src/lib/security";
import { formDetailSchema } from "@/src/lib/validation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const sessionUser = await getSessionUser();
  if (!sessionUser) return unauthorizedResponse();

  try {
    const body = await request.json();
    const parsed = formDetailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    if (email !== sessionUser.email) {
      const taken = await prisma.user.findUnique({ where: { email } });
      if (taken && taken.id !== sessionUser.id) {
        return NextResponse.json(
          { error: "Email tersebut sudah digunakan oleh akun lain." },
          { status: 409 }
        );
      }
    }

    const current = await prisma.user.findUnique({
      where: { id: sessionUser.id },
    });
    if (!current) return unauthorizedResponse();

    const updated = await prisma.user.update({
      where: { id: sessionUser.id },
      data: {
        clientCode: current.clientCode || generateClientCode(),
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        profileCompleted: true,
      },
    });

    return NextResponse.json({ user: serializeUser(updated) });
  } catch (err) {
    console.error("Form detail error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan detail profil." },
      { status: 500 }
    );
  }
}
