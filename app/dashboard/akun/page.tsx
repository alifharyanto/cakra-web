"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/src/components/portal/PageHeader";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { ErrorState, Skeleton } from "@/src/components/ui/states";
import { useToast } from "@/src/components/ui/toast";

interface ProfileInfo {
  clientCode: string | null;
  name: string;
  email: string;
  phone: string | null;
  authProvider: string;
}

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
}

export default function ClientProfilePage() {
  const { showToast } = useToast();
  const [account, setAccount] = useState<ProfileInfo | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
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
        setLoadError("Data profil gagal dimuat.");
        return;
      }
      setAccount(data.user);
      setName(data.user.name || "");
      setEmail(data.user.email || "");
      setPhone(data.user.phone || "");
    } catch {
      setLoadError("Koneksi bermasalah. Profil belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (name.trim().length < 2) errs.name = "Isi nama minimal 2 karakter.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Format email belum valid.";
    }
    if (phone.replace(/\D/g, "").length < 9) {
      errs.phone = "Isi nomor WhatsApp aktif minimal 9 digit.";
    }
    return errs;
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAccount(data.user);
        showToast("Profil sudah disimpan.", "success");
      } else {
        setFormError(data.error || "Perubahan gagal disimpan.");
      }
    } catch {
      setFormError("Koneksi bermasalah. Perubahan belum tersimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-8">
      <PageHeader
        title="Profil"
        description="Perbarui nama lengkap, email, dan nomor WhatsApp aktif Anda."
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/akun/password">Ubah password</Link>
          </Button>
        }
      />

      {loading ? (
        <Card className="space-y-4 p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : (
        <div className="space-y-4">
          {account && (
            <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ink-secondary)]">
              <span>Kode klien: {account.clientCode || "-"}</span>
              <Badge variant="secondary">
                {account.authProvider === "BOTH"
                  ? "Lokal dan Google"
                  : account.authProvider === "GOOGLE"
                  ? "Google"
                  : "Lokal"}
              </Badge>
            </div>
          )}

          <Card className="p-5 sm:p-6">
            <form onSubmit={saveProfile} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-name"
                  className="block text-[14px] font-medium text-[var(--ink)]"
                >
                  Nama lengkap
                </label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name)
                      setFieldErrors((p) => ({ ...p, name: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name && (
                  <p className="text-[12px] text-red-700">{fieldErrors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-email"
                  className="block text-[14px] font-medium text-[var(--ink)]"
                >
                  Email
                </label>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email)
                      setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                />
                {fieldErrors.email && (
                  <p className="text-[12px] text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-phone"
                  className="block text-[14px] font-medium text-[var(--ink)]"
                >
                  Nomor WhatsApp
                </label>
                <Input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  placeholder="081234567890"
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (fieldErrors.phone)
                      setFieldErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone && (
                  <p className="text-[12px] text-red-700">
                    {fieldErrors.phone}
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
                  Simpan profil
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
