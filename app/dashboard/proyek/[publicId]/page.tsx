"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ClientProjectView } from "@/src/components/projects/ClientProjectView";
import { EditClientProjectModal } from "@/src/components/projects/EditClientProjectModal";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/src/components/ui/states";
import type { ProjectDetailData } from "@/src/components/projects/types";

function ProjectDetailByPublicIdInner() {
  const params = useParams<{ publicId: string }>();
  const publicId = params?.publicId;
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    if (!publicId) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(publicId)}`, {
        cache: "no-store",
      });
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat detail proyek.");
        return;
      }
      setProject(data.project);
    } catch {
      setError("Koneksi bermasalah. Detail proyek belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [publicId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Card className="space-y-4 p-6">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        title="Proyek tidak ditemukan"
        description="Halaman yang Anda buka tidak tersedia atau bukan milik akun Anda."
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/proyek">Kembali ke Proyek saya</Link>
          </Button>
        }
      />
    );
  }

  if (error || !project) {
    return (
      <ErrorState
        message={error || "Terjadi kendala saat membuka proyek."}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Link
        href="/dashboard/proyek"
        className="inline-block rounded-[8px] text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
      >
        Kembali ke Proyek saya
      </Link>
      <Card className="p-5 sm:p-6">
        <ClientProjectView
          project={project}
          onEditDetails={() => setEditing(true)}
        />
      </Card>
      {editing && (
        <EditClientProjectModal
          project={project}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setProject(updated);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

export default function ClientProjectDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="text-[14px] text-[var(--ink-secondary)]">
          Memuat proyek...
        </div>
      }
    >
      <ProjectDetailByPublicIdInner />
    </Suspense>
  );
}
