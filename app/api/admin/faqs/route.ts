import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { slugify } from "@/src/lib/format";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { faqSchema } from "@/src/lib/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const faqs = await prisma.faqItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ faqs });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  const body = await request.json();
  const parsed = faqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data FAQ tidak valid." },
      { status: 400 }
    );
  }

  const slug = `${slugify(parsed.data.slug || parsed.data.question).slice(0, 60)}-${Date.now().toString().slice(-4)}`;
  const faq = await prisma.faqItem.create({
    data: {
      slug,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json({ faq }, { status: 201 });
}
