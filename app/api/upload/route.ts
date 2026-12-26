import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const DOC_TYPES = new Set([
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-rar-compressed",
  "application/vnd.rar",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const purpose = String(formData.get("purpose") || "general");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Pilih file terlebih dahulu." },
        { status: 400 }
      );
    }

    if ((purpose === "product" || purpose === "logo") && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengunggah gambar ini." },
        { status: 403 }
      );
    }

    const isFilePurpose = purpose === "cs_file";
    const isImage = IMAGE_TYPES.has(file.type);
    const isDoc = DOC_TYPES.has(file.type) || isFilePurpose;

    if (!isFilePurpose && !isImage) {
      return NextResponse.json(
        { error: "Format gambar harus PNG, JPG, WEBP, atau GIF." },
        { status: 400 }
      );
    }

    if (isFilePurpose && !isImage && !DOC_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error:
            "Format file tidak didukung. Gunakan PDF, ZIP, DOC/DOCX, XLS/XLSX, TXT, CSV, atau gambar.",
        },
        { status: 400 }
      );
    }

    const maxBytes = isFilePurpose && !isImage ? MAX_FILE_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: `Ukuran file maksimal ${isFilePurpose && !isImage ? 8 : 4} MB.`,
        },
        { status: 400 }
      );
    }

    if (!isDoc && !isImage) {
      return NextResponse.json({ error: "File tidak valid." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");

    const asset = await prisma.mediaAsset.create({
      data: {
        filename: file.name.slice(0, 240) || "attachment",
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        data: base64,
      },
      select: { id: true, filename: true, mimeType: true, sizeBytes: true },
    });

    return NextResponse.json(
      {
        id: asset.id,
        url: `/api/media/${asset.id}`,
        filename: asset.filename,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        kind: isImage ? "IMAGE" : "FILE",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah file." },
      { status: 500 }
    );
  }
}
