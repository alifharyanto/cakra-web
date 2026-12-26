import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  hashPassword,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { generateClientCode } from "@/src/lib/security";
import { z } from "zod";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(191),
  password: z.string().min(8).max(128),
  role: z.enum(["USER", "ADMIN"]).default("USER"),
  phone: z.string().trim().min(9, "Nomor WhatsApp minimal 9 digit").max(40),
  adminTag: z.string().trim().max(80).optional().or(z.literal("")),
});

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const users = await prisma.user.findMany({
    select: {
      id: true,
      clientCode: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      adminTag: true,
      avatarUrl: true,
      authProvider: true,
      profileCompleted: true,
      googleId: true,
      lastLoginAt: true,
      lastIpAddress: true,
      createdAt: true,
      _count: {
        select: {
          orders: true,
          projects: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      hasGoogle: Boolean(u.googleId),
      googleId: undefined,
    })),
  });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const admin = await getSessionUser();
  if (!admin) return unauthorizedResponse();
  if (admin.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data akun tidak valid." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "Email sudah terdaftar." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.user.create({
    data: {
      clientCode: generateClientCode(),
      name: parsed.data.name,
      email,
      passwordHash,
      role: parsed.data.role,
      phone: parsed.data.phone,
      adminTag: parsed.data.adminTag || null,
      authProvider: "LOCAL",
      profileCompleted: true,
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
      createdAt: true,
    },
  });

  return NextResponse.json({ user: created }, { status: 201 });
}
