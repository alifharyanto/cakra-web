import { NextResponse } from "next/server";
import {
  databaseUnavailableResponse,
  forbiddenResponse,
  getSessionUser,
  unauthorizedResponse,
} from "@/src/lib/auth";
import { isMidtransConfigured } from "@/src/lib/midtrans";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";

interface TableMetricRow {
  tableName: string;
  tableRows: bigint | number;
  dataBytes: bigint | number;
  indexBytes: bigint | number;
  totalBytes: bigint | number;
}

interface StatusRow {
  Variable_name: string;
  Value: string;
}

function parseDatabaseEndpointSafe() {
  const raw = process.env.DATABASE_URL || "";
  try {
    const u = new URL(raw);
    return {
      protocol: u.protocol.replace(":", ""),
      host: u.hostname,
      port: u.port || "4000",
      database: u.pathname.replace(/^\//, "") || "-",
      user: decodeURIComponent(u.username || "-"),
      ssl: u.searchParams.get("sslaccept") || "default",
    };
  } catch {
    return {
      protocol: "mysql",
      host: "-",
      port: "-",
      database: "-",
      user: "-",
      ssl: "-",
    };
  }
}

export async function GET() {
  if (!isDatabaseConfigured()) return databaseUnavailableResponse();
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "ADMIN") return forbiddenResponse();

  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - start;

    const endpoint = parseDatabaseEndpointSafe();

    const [
      rawTables,
      metaRows,
      statusRows,
      mediaStats,
      hits24h,
      hits7d,
      totalHits,
      topPathsRaw,
      recentTraffic,
    ] = await Promise.all([
      prisma.$queryRawUnsafe<TableMetricRow[]>(`
        SELECT
          TABLE_NAME AS tableName,
          COALESCE(TABLE_ROWS, 0) AS tableRows,
          COALESCE(DATA_LENGTH, 0) AS dataBytes,
          COALESCE(INDEX_LENGTH, 0) AS indexBytes,
          COALESCE(DATA_LENGTH, 0) + COALESCE(INDEX_LENGTH, 0) AS totalBytes
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        ORDER BY totalBytes DESC
      `),
      prisma.$queryRawUnsafe<
        Array<{ version: string; dbName: string; currentUser: string; serverTime: Date | string }>
      >(
        "SELECT VERSION() AS version, DATABASE() AS dbName, CURRENT_USER() AS currentUser, NOW() AS serverTime"
      ),
      prisma
        .$queryRawUnsafe<StatusRow[]>(
          `SHOW GLOBAL STATUS WHERE Variable_name IN (
            'Uptime', 'Threads_connected', 'Queries', 'Questions',
            'Bytes_received', 'Bytes_sent', 'Connections', 'Slow_queries'
          )`
        )
        .catch(() => [] as StatusRow[]),
      prisma.mediaAsset.aggregate({
        _count: { id: true },
        _sum: { sizeBytes: true },
      }),
      prisma.trafficLog.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
      prisma.trafficLog.count({
        where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      }),
      prisma.trafficLog.count(),
      prisma.trafficLog.groupBy({
        by: ["path"],
        where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
        _count: { path: true },
        orderBy: { _count: { path: "desc" } },
        take: 10,
      }),
      prisma.trafficLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const statusMap = Object.fromEntries(
      statusRows.map((s) => [s.Variable_name, s.Value])
    );

    const tables = rawTables.map((t) => ({
      tableName: String(t.tableName),
      tableRows: Number(t.tableRows),
      dataBytes: Number(t.dataBytes),
      indexBytes: Number(t.indexBytes),
      totalBytes: Number(t.totalBytes),
    }));

    const totalBytes = tables.reduce((acc, t) => acc + t.totalBytes, 0);
    const totalRows = tables.reduce((acc, t) => acc + t.tableRows, 0);
    const meta = metaRows[0];

    return NextResponse.json({
      connection: endpoint,
      database: {
        provider: "TiDB Cloud (MySQL-compatible)",
        version: meta?.version || "TiDB",
        activeDatabase: meta?.dbName || endpoint.database,
        currentUser: meta?.currentUser || endpoint.user,
        serverTime: meta?.serverTime ? String(meta.serverTime) : null,
        latencyMs,
        totalTables: tables.length,
        totalRows,
        totalBytes,
        mediaCount: mediaStats._count.id,
        mediaBytes: mediaStats._sum.sizeBytes ?? 0,
        storageLimitMb: Number(process.env.DB_STORAGE_LIMIT_MB || 5120),
        tables,
      },
      serverStatus: {
        uptimeSeconds: Number(statusMap.Uptime || 0),
        threadsConnected: Number(statusMap.Threads_connected || 0),
        queriesTotal: Number(statusMap.Queries || statusMap.Questions || 0),
        bytesReceived: Number(statusMap.Bytes_received || 0),
        bytesSent: Number(statusMap.Bytes_sent || 0),
        connectionsTotal: Number(statusMap.Connections || 0),
        slowQueries: Number(statusMap.Slow_queries || 0),
      },
      hosting: {
        provider:
          process.env.HOSTING_PROVIDER || "Vercel / TiDB Cloud Serverless",
        storageLimitMb: Number(process.env.HOSTING_STORAGE_LIMIT_MB || 1024),
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || "production",
        midtransMode:
          process.env.MIDTRANS_IS_PRODUCTION === "false"
            ? "Sandbox"
            : "Production",
        midtransConfigured: isMidtransConfigured(),
      },
      traffic: {
        hits24h,
        hits7d,
        totalHits,
        topPaths: topPathsRaw.map((p) => ({
          path: p.path,
          hits: p._count.path,
        })),
        recent: recentTraffic,
      },
    });
  } catch (err) {
    console.error("Admin database metrics error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil metrik live dari host database TiDB." },
      { status: 500 }
    );
  }
}
