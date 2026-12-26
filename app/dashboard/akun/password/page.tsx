"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { ErrorState, Skeleton } from "@/src/components/ui/states";
import { useToast } from "@/src/components/ui/toast";

interface FieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export default function ClientPasswordPage() {
  const { showToast } = useToast();
  const [hasPassword, setHasPassword] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setLoadError("Status akun gagal dimuat.");
        return;
      }
      setHasPassword(Boolean(data.user.hasPassword));
    } catch {
      setLoadError("Koneksi bermasalah. Halaman belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (hasPassword && !currentPassword) {
      errs.currentPassword = "Isi password Anda saat ini.";
    }
    if (newPassword.length < 8) {
      errs.newPassword = "Password baru minimal 8 karakter.";
    }
    if (confirmPassword !== newPassword) {
      errs.confirmPassword = "Ulangi password baru dengan isi yang sama.";
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || "Password sudah diperbarui.", "success");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setHasPassword(true);
      } else {
        setFormError(data.error || "Password gagal disimpan.");
      }
    } catch {
      setFormError("Koneksi bermasalah. Password belum berubah.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-8">
      <PageHeader
        title={hasPassword ? "Ubah password" : "Buat password lokal"}
        description={
          hasPassword
            ? "Ganti password akun Anda dengan kata sandi baru minimal 8 karakter."
            : "Akun Anda terhubung dengan Google. Tambahkan password agar bisa masuk memakai email."
        }
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/akun">Kembali ke profil</Link>
          </Button>
        }
      />

      {loading ? (
        <Card className="space-y-4 p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {hasPassword && (
              <div className="space-y-1.5">
                <label
                  htmlFor="pw-current"
                  className="block text-[14px] font-medium text-[var(--ink)]"
                >
                  Password saat ini
                </label>
                <Input
                  id="pw-current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (fieldErrors.currentPassword)
                      setFieldErrors((p) => ({
                        ...p,
                        currentPassword: undefined,
                      }));
                  }}
                  aria-invalid={Boolean(fieldErrors.currentPassword)}
                />
                {fieldErrors.currentPassword && (
                  <p className="text-[12px] text-red-700">
                    {fieldErrors.currentPassword}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="pw-new"
                className="block text-[14px] font-medium text-[var(--ink)]"
              >
                Password baru
              </label>
              <Input
                id="pw-new"
                type="password"
                value={newPassword}
                placeholder="Minimal 8 karakter"
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword)
                    setFieldErrors((p) => ({ ...p, newPassword: undefined }));
                }}
                aria-invalid={Boolean(fieldErrors.newPassword)}
              />
              {fieldErrors.newPassword && (
                <p className="text-[12px] text-red-700">
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pw-confirm"
                className="block text-[14px] font-medium text-[var(--ink)]"
              >
                Ulangi password baru
              </label>
              <Input
                id="pw-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword)
                    setFieldErrors((p) => ({
                      ...p,
                      confirmPassword: undefined,
                    }));
                }}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
              />
              {fieldErrors.confirmPassword && (
                <p className="text-[12px] text-red-700">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            {formError && (
              <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                {formError}
              </p>
            )}

            <div className="pt-2">
              <Button type="submit" loading={saving}>
                Simpan password
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
