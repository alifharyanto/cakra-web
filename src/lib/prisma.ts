import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  if (!url) return false;
  if (url.includes("USER.root:PASSWORD@")) return false;
  return url.startsWith("mysql://") || url.startsWith("mysqls://");
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  message: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      message:
        "DATABASE_URL TiDB belum diisi di .env / .env.local. Website memakai data cadangan statis sementara.",
    };
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      configured: true,
      connected: true,
      message: "Terhubung ke TiDB Cloud via Prisma.",
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      message:
        err instanceof Error
          ? `Gagal terhubung ke TiDB: ${err.message.slice(0, 180)}`
          : "Gagal terhubung ke TiDB.",
    };
  }
}
