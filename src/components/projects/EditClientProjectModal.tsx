"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";
import type { ProjectDetailData } from "./types";

interface EditClientProjectModalProps {
  project: ProjectDetailData;
  onClose: () => void;
  onSaved: (updated: ProjectDetailData) => void;
}

export function EditClientProjectModal({
  project,
  onClose,
  onSaved,
}: EditClientProjectModalProps) {
  const [websiteName, setWebsiteName] = useState(
    project.websiteName || project.title
  );
  const [description, setDescription] = useState(project.description || "");
  const [contactName, setContactName] = useState(project.contactName || "");
  const [contactEmail, setContactEmail] = useState(project.contactEmail || "");
  const [contactWhatsapp, setContactWhatsapp] = useState(
    project.contactWhatsapp || ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(project.publicId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          websiteName,
          description,
          contactName,
          contactEmail,
          contactWhatsapp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Perubahan gagal disimpan. Coba lagi.");
        return;
      }
      onSaved(data.project);
    } catch {
      setError("Koneksi bermasalah. Perubahan belum tersimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[#E4E4E0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-stone-950">
            Ubah detail proyek
          </h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Tutup">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          {error && (
            <p className="border-l-2 border-red-600 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-stone-700">
              Nama website
            </label>
            <Input
              required
              value={websiteName}
              onChange={(e) => setWebsiteName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-stone-700">
              Deskripsi proyek
            </label>
            <Textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-stone-700">
                Nama kontak
              </label>
              <Input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-stone-700">
                Nomor WhatsApp
              </label>
              <Input
                required
                value={contactWhatsapp}
                onChange={(e) => setContactWhatsapp(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-stone-700">
              Email kontak
            </label>
            <Input
              required
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E4E4E0] pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan perubahan"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
