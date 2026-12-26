import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { consultationCreateSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const consultations = await prisma.consultation.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ consultations });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return databaseUnavailableResponse();
  }

  try {
    const body = await request.json();
    const parsed = consultationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    const consultation = await prisma.consultation.create({
      data: {
        userId: sessionUser?.id ?? null,
        name: parsed.data.name,
        company: parsed.data.company || "-",
        email: parsed.data.email.toLowerCase(),
        whatsapp: parsed.data.whatsapp,
        projectType: parsed.data.projectType,
        source: parsed.data.source ?? "Website",
        notes: parsed.data.notes ?? null,
        status: "NEW",
      },
    });

    return NextResponse.json({ consultation }, { status: 201 });
  } catch (err) {
    console.error("Create consultation error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan permintaan konsultasi." },
      { status: 500 }
    );
  }
}
