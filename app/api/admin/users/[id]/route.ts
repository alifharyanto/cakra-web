import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { verifyAdminDeleteOtp } from "@/src/lib/security";
import { z } from "zod";

const patchUserSchema = z.object({
  role: z.enum(["USER", "ADMIN"]).optional(),
  name: z.string().trim().min(2).max(160).optional(),
  email: z.string().trim().email().max(191).optional(),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  adminTag: z.string().trim().max(80).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const admin = await getSessionUser();
  if (!admin) return unauthorizedResponse();
  if (admin.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const email = parsed.data.email?.toLowerCase();
  if (email) {
    const taken = await prisma.user.findUnique({ where: { email } });
    if (taken && taken.id !== id) {
      return NextResponse.json(
        { error: "Email tersebut sudah digunakan akun lain." },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      role: parsed.data.role,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone === "" ? null : parsed.data.phone,
      adminTag:
        parsed.data.adminTag === "" ? null : parsed.data.adminTag,
    },
    select: {
      id: true,
      clientCode: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      adminTag: true,
      authProvider: true,
      lastLoginAt: true,
      lastIpAddress: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const admin = await getSessionUser();
  if (!admin) return unauthorizedResponse();
  if (admin.role !== "ADMIN") return forbiddenResponse();

  const { id } = await context.params;
  if (id === admin.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun admin yang sedang dipakai." },
      { status: 400 }
    );
  }

  // Wajib verifikasi A2F / OTP Admin yang tertanam di .env
  const otpHeader = request.headers.get("x-admin-otp") || "";
  let otpBody = "";
  try {
    const body = (await request.json()) as { otpCode?: string };
    otpBody = body.otpCode || "";
  } catch {
    otpBody = "";
  }

  const verification = verifyAdminDeleteOtp(otpBody || otpHeader);
  if (!verification.ok) {
    return NextResponse.json({ error: verification.error }, { status: 403 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
