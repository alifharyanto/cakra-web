import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return new NextResponse("Service Unavailable", { status: 503 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const forceDownload = searchParams.get("download") === "1";

  const asset = await prisma.mediaAsset.findUnique({
    where: { id },
    select: { data: true, mimeType: true, filename: true },
  });

  if (!asset) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const safeName = asset.filename.replace(/["\r\n]/g, "_");
  const buffer = Buffer.from(asset.data, "base64");
  const headers: Record<string, string> = {
    "Content-Type": asset.mimeType,
    "Content-Length": String(buffer.length),
    "Cache-Control": "public, max-age=31536000, immutable",
  };
  if (forceDownload) {
    headers["Content-Disposition"] = `attachment; filename="${safeName}"`;
  }

  return new NextResponse(buffer, { status: 200, headers });
}
