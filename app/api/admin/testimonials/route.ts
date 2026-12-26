import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { slugify } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { testimonialSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const testimonials = await prisma.testimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ testimonials });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = testimonialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data testimoni tidak valid." },
      { status: 400 }
    );
  }

  const slug = `${slugify(parsed.data.slug || parsed.data.name).slice(0, 60)}-${Date.now().toString().slice(-4)}`;
  const testimonial = await prisma.testimonial.create({
    data: {
      slug,
      initials: parsed.data.initials.toUpperCase(),
      avatarTone: parsed.data.avatarTone,
      name: parsed.data.name,
      roleCompany: parsed.data.roleCompany,
      quote: parsed.data.quote,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json({ testimonial }, { status: 201 });
}
