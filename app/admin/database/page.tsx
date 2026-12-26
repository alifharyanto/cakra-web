"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Wifi } from "lucide-react";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { formatDateTimeID } from "@/src/lib/format";

interface DbMetrics {
  connection: {
    protocol: string;
    host: string;
    port: string;
    database: string;
    user: string;
    ssl: string;
  };
  database: {
    provider: string;
    version: string;
    activeDatabase: string;
    currentUser: string;
    serverTime: string | null;
    latencyMs: number;
    totalTables: number;
    totalRows: number;
    totalBytes: number;
    mediaCount: number;
    mediaBytes: number;
    storageLimitMb: number;
    tables: Array<{
      tableName: string;
      tableRows: number;
      dataBytes: number;
      indexBytes: number;
      totalBytes: number;
    }>;
  };
  serverStatus: {
    uptimeSeconds: number;
    threadsConnected: number;
    queriesTotal: number;
    bytesReceived: number;
    bytesSent: number;
    connectionsTotal: number;
    slowQueries: number;
  };
  hosting: {
    provider: string;
    storageLimitMb: number;
    nodeVersion: string;
    environment: string;
    midtransMode: string;
    midtransConfigured: boolean;
  };
  traffic: {
    hits24h: number;
    hits7d: number;
    totalHits: number;
    topPaths: Array<{ path: string; hits: number }>;
    recent: Array<{
      id: string;
      path: string;
      method: string;
      ipAddress: string | null;
      createdAt: string;
    }>;
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatUptime(sec: number): string {
  if (!sec) return "-";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${d}h ${h}j ${m}m`;
}

export default function AdminDatabasePage() {
  const [data, setData] = useState<DbMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/database", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengambil data server database.");
        return;
      }
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const usedMb = data ? data.database.totalBytes / (1024 * 1024) : 0;
  const limitMb = data?.database.storageLimitMb || 5120;
  const usedPercent = Math.min(100, (usedMb / limitMb) * 100);

  const kpis = [
    {
      label: "Ukuran Database",
      value: data ? formatBytes(data.database.totalBytes) : "-",
      sub: data
        ? `${data.database.totalRows} baris, ${data.database.mediaCount} media (${formatBytes(data.database.mediaBytes)})`
        : "",
    },
    {
      label: "Total Query",
      value: data ? data.serverStatus.queriesTotal.toLocaleString("id-ID") : "-",
      sub: data ? `Uptime ${formatUptime(data.serverStatus.uptimeSeconds)}` : "",
    },
    {
      label: "Traffic Host (IO)",
      value: data
        ? formatBytes(
            data.serverStatus.bytesReceived + data.serverStatus.bytesSent
          )
        : "-",
      sub: data
        ? `In ${formatBytes(data.serverStatus.bytesReceived)} / Out ${formatBytes(data.serverStatus.bytesSent)}`
        : "",
    },
    {
      label: "Kunjungan",
      value: data ? `${data.traffic.hits24h} / 24j` : "-",
      sub: data
        ? `${data.serverStatus.threadsConnected} thread aktif, ${data.traffic.hits7d} hit / 7h`
        : "",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
            Database &amp; Traffic
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Metrik langsung dari host database di <code>.env.local</code>.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-[#8B1E2B]">
          {error}
        </div>
      )}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200/80 bg-teal-50/60 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Wifi className="h-4 w-4 text-teal-800" />
            <div>
              <p className="text-[12px] font-medium text-emerald-800">
                Terhubung live
              </p>
              <p className="font-mono text-xs font-medium text-[var(--ink)]">
                {data.connection.protocol}://{data.connection.host}:
                {data.connection.port}/{data.database.activeDatabase}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="success">User: {data.database.currentUser}</Badge>
            <Badge variant="secondary">SSL: {data.connection.ssl}</Badge>
            <Badge variant="brand">{data.database.latencyMs} ms</Badge>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--border)] bg-white lg:grid-cols-4 lg:divide-x lg:divide-[var(--border)]">
        {kpis.map((item, idx) => (
          <div
            key={item.label}
            className={`px-5 py-4 ${
              idx < 2 ? "border-b border-[var(--border)] lg:border-b-0" : ""
            } ${idx % 2 === 1 ? "border-l border-[var(--border)] lg:border-l-0" : ""}`}
          >
            <p className="text-xs font-medium text-[var(--ink-secondary)]">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-[var(--ink)]">
              {item.value}
            </p>
            {item.sub && (
              <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">{item.sub}</p>
            )}
          </div>
        ))}
      </div>

      {data && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-7">
            <CardHeader className="flex-row items-center justify-between space-y-0 border-b border-[var(--border)] px-5 py-3.5">
              <CardTitle className="text-sm font-semibold">
                Tabel ({data.database.version})
              </CardTitle>
              <span className="text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                {usedPercent.toFixed(3)}% dari {limitMb} MB
              </span>
            </CardHeader>
            <div className="border-b border-[var(--border)] px-5 py-3">
              <div className="h-1.5 overflow-hidden rounded-[6px] bg-[var(--bg)]">
                <div
                  className="h-full rounded-[6px] bg-[var(--brand)]"
                  style={{ width: `${Math.max(usedPercent, 1)}%` }}
                />
              </div>
            </div>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] font-medium text-[var(--ink-secondary)]">
                      <th className="px-4 py-2">Tabel</th>
                      <th className="px-4 py-2 text-right">Baris</th>
                      <th className="px-4 py-2 text-right">Data</th>
                      <th className="px-4 py-2 text-right">Index</th>
                      <th className="px-4 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.database.tables.map((t) => (
                      <tr key={t.tableName} className="hover:bg-[var(--surface-subtle)]">
                        <td className="px-4 py-2 font-mono font-medium text-[var(--ink)]">
                          {t.tableName}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-[var(--ink-secondary)]">
                          {t.tableRows}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-[var(--ink-secondary)]">
                          {formatBytes(t.dataBytes)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-[var(--ink-secondary)]">
                          {formatBytes(t.indexBytes)}
                        </td>
                        <td className="px-4 py-2 text-right font-medium tabular-nums text-[var(--ink)]">
                          {formatBytes(t.totalBytes)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5 lg:col-span-5">
            <Card>
              <CardHeader className="border-b border-[var(--border)] px-5 py-3.5">
                <CardTitle className="text-sm font-semibold">
                  Server &amp; Hosting
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-[var(--border)] p-0 text-xs">
                {[
                  { label: "Host DB", value: data.connection.host, mono: true },
                  {
                    label: "Total koneksi",
                    value: String(data.serverStatus.connectionsTotal),
                  },
                  {
                    label: "Slow queries",
                    value: String(data.serverStatus.slowQueries),
                  },
                  {
                    label: "Midtrans",
                    value: data.hosting.midtransConfigured
                      ? data.hosting.midtransMode
                      : "Belum diset",
                  },
                  {
                    label: "Runtime",
                    value: `Node ${data.hosting.nodeVersion}`,
                    mono: true,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 px-5 py-2.5"
                  >
                    <span className="text-[var(--ink-secondary)]">{row.label}</span>
                    <span
                      className={`truncate font-medium text-[var(--ink)] ${
                        row.mono ? "font-mono" : "tabular-nums"
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-[var(--border)] px-5 py-3.5">
                <CardTitle className="text-sm font-semibold">
                  Halaman Populer (7 Hari)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 text-xs">
                {data.traffic.topPaths.length === 0 ? (
                  <p className="px-5 py-6 text-center text-[var(--ink-secondary)]">
                    Belum ada data traffic.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {data.traffic.topPaths.map((p) => (
                      <div
                        key={p.path}
                        className="flex items-center justify-between gap-2 px-5 py-2.5"
                      >
                        <span className="truncate font-mono text-[var(--ink)]">
                          {p.path}
                        </span>
                        <span className="shrink-0 font-medium tabular-nums text-[var(--ink)]">
                          {p.hits} hit
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {data && data.traffic.recent.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[var(--border)] px-5 py-3.5">
            <CardTitle className="text-sm font-semibold">
              Log Kunjungan Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] font-medium text-[var(--ink-secondary)]">
                    <th className="px-4 py-2">Waktu</th>
                    <th className="px-4 py-2">Path</th>
                    <th className="px-4 py-2">Metode</th>
                    <th className="px-4 py-2">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.traffic.recent.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--surface-subtle)]">
                      <td className="px-4 py-2 text-[var(--ink-secondary)]">
                        {formatDateTimeID(log.createdAt)}
                      </td>
                      <td className="px-4 py-2 font-mono font-medium text-[var(--ink)]">
                        {log.path}
                      </td>
                      <td className="px-4 py-2 text-[var(--ink-secondary)]">{log.method}</td>
                      <td className="px-4 py-2 font-mono text-[var(--ink-secondary)]">
                        {log.ipAddress || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
