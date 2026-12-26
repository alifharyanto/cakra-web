import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { z } from "zod";

const settingsSchema = z.object({
  settings: z.array(
    z.object({
      key: z.string().trim().min(1).max(120),
      value: z.string().trim().max(2000),
      label: z.string().trim().min(1).max(160).optional(),
    })
  ),
});

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const settings = await prisma.siteSetting.findMany({
    orderBy: { key: "asc" },
  });
  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Format pengaturan tidak valid." },
      { status: 400 }
    );
  }

  const results = await Promise.all(
    parsed.data.settings.map((s) =>
      prisma.siteSetting.upsert({
        where: { key: s.key },
        update: { value: s.value, label: s.label ?? s.key },
        create: { key: s.key, value: s.value, label: s.label ?? s.key },
      })
    )
  );

  return NextResponse.json({ settings: results });
}
