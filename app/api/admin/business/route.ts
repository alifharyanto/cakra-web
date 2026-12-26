import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { DEFAULT_BUSINESS_PROFILE, normalizeWhatsappDigits } from "@/src/lib/business";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { z } from "zod";

const businessSchema = z.object({
  businessName: z.string().trim().min(2, "Nama bisnis wajib diisi").max(160),
  legalName: z.string().trim().max(200).optional().or(z.literal("")),
  about: z.string().trim().min(5, "Deskripsi singkat wajib diisi").max(1500),
  email: z.string().trim().email("Email bisnis tidak valid").max(191),
  phone: z.string().trim().min(6, "Nomor telepon / WA wajib diisi").max(64),
  address: z.string().trim().max(1000).optional().or(z.literal("")),
  logoUrl: z.string().trim().max(512).nullable().optional().or(z.literal("")),
  instagram: z.string().trim().max(255).optional().or(z.literal("")),
  facebook: z.string().trim().max(255).optional().or(z.literal("")),
  linkedin: z.string().trim().max(255).optional().or(z.literal("")),
  tiktok: z.string().trim().max(255).optional().or(z.literal("")),
  twitter: z.string().trim().max(255).optional().or(z.literal("")),
  youtube: z.string().trim().max(255).optional().or(z.literal("")),
});

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const row = await prisma.businessProfile.findUnique({
    where: { id: "default" },
  });

  return NextResponse.json({
    business: row ?? {
      id: "default",
      ...DEFAULT_BUSINESS_PROFILE,
      logoUrl: null,
    },
  });
}

export async function PUT(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  try {
    const body = await request.json();
    const parsed = businessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data bisnis tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const saved = await prisma.businessProfile.upsert({
      where: { id: "default" },
      update: {
        businessName: d.businessName,
        legalName: d.legalName || null,
        about: d.about,
        email: d.email,
        phone: d.phone,
        address: d.address || null,
        logoUrl: d.logoUrl || null,
        instagram: d.instagram || null,
        facebook: d.facebook || null,
        linkedin: d.linkedin || null,
        tiktok: d.tiktok || null,
        twitter: d.twitter || null,
        youtube: d.youtube || null,
      },
      create: {
        id: "default",
        businessName: d.businessName,
        legalName: d.legalName || null,
        about: d.about,
        email: d.email,
        phone: d.phone,
        address: d.address || null,
        logoUrl: d.logoUrl || null,
        instagram: d.instagram || null,
        facebook: d.facebook || null,
        linkedin: d.linkedin || null,
        tiktok: d.tiktok || null,
        twitter: d.twitter || null,
        youtube: d.youtube || null,
      },
    });

    // Sinkronkan juga ke SiteSetting whatsapp_number / contact_email / address agar konsisten di semua helper
    await Promise.all([
      prisma.siteSetting.upsert({
        where: { key: "whatsapp_number" },
        update: { value: normalizeWhatsappDigits(d.phone) },
        create: {
          key: "whatsapp_number",
          label: "Nomor WhatsApp Resmi (tanpa +)",
          value: normalizeWhatsappDigits(d.phone),
        },
      }),
      prisma.siteSetting.upsert({
        where: { key: "contact_email" },
        update: { value: d.email },
        create: { key: "contact_email", label: "Email Resmi", value: d.email },
      }),
      prisma.siteSetting.upsert({
        where: { key: "office_address" },
        update: { value: d.address || "" },
        create: {
          key: "office_address",
          label: "Alamat Kantor",
          value: d.address || "",
        },
      }),
    ]);

    return NextResponse.json({ business: saved });
  } catch (err) {
    console.error("Save business profile error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan data bisnis." },
      { status: 500 }
    );
  }
}
