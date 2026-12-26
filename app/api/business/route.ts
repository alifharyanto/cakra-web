import { NextResponse } from "next/server";
import { getBusinessProfile } from "@/src/lib/business";

export async function GET() {
  const business = await getBusinessProfile();
  return NextResponse.json({ business });
}
