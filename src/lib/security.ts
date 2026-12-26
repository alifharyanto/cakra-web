import crypto from "crypto";
import { prisma, isDatabaseConfigured } from "./prisma";

export function generateClientCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `CW/${suffix}`;
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "127.0.0.1";
}

export function verifyAdminDeleteOtp(inputCode: string): {
  ok: boolean;
  error?: string;
} {
  const expected = process.env.ADMIN_DELETE_OTP?.trim();
  if (!expected) {
    return {
      ok: false,
      error:
        "ADMIN_DELETE_OTP belum dikonfigurasi di .env / .env.local. Tambahkan kode verifikasi admin terlebih dahulu.",
    };
  }
  const provided = inputCode.trim();
  if (!provided) {
    return { ok: false, error: "Masukkan kode verifikasi A2F/OTP admin." };
  }

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return {
      ok: false,
      error: "Kode verifikasi A2F/OTP admin tidak sesuai.",
    };
  }
  return { ok: true };
}

export async function logTraffic(params: {
  path: string;
  method?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.trafficLog.create({
      data: {
        path: params.path.slice(0, 255),
        method: (params.method || "GET").slice(0, 12),
        ipAddress: params.ipAddress?.slice(0, 64) ?? null,
        userAgent: params.userAgent?.slice(0, 255) ?? null,
      },
    });
  } catch {
    // Non-blocking: jangan mengganggu request utama bila pencatatan traffic gagal
  }
}
