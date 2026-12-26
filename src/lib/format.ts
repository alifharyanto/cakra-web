export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("Rp", "Rp ");
}

export function formatDateID(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeID(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatHistoryDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `Riwayat ${dd}/${mm}/${yy}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

export function generateCode(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tail = Date.now().toString().slice(-4);
  return `${prefix}-${year}-${tail}${rand}`;
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Menunggu Bayar",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  PAID: {
    label: "Lunas",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  EXPIRED: {
    label: "Kedaluwarsa",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "border-rose-200 bg-rose-50 text-rose-800",
  },
};

export const PROJECT_STATUS_META: Record<
  string,
  { label: string; className: string; step: number }
> = {
  DISCOVERY: {
    label: "Riset & Briefing",
    className: "border-slate-200 bg-slate-100 text-slate-700",
    step: 1,
  },
  DESIGN: {
    label: "Desain UI/UX",
    className: "border-violet-200 bg-violet-50 text-violet-800",
    step: 2,
  },
  DEVELOPMENT: {
    label: "Pengembangan",
    className: "border-blue-200 bg-blue-50 text-blue-800",
    step: 3,
  },
  REVIEW: {
    label: "Uji & Revisi",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    step: 4,
  },
  LIVE: {
    label: "Sudah Tayang",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    step: 5,
  },
  MAINTENANCE: {
    label: "Perawatan",
    className: "border-[#F5D0D5] bg-[#FDF2F4] text-[#8B1E2B]",
    step: 6,
  },
};

export const TICKET_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  OPEN: {
    label: "Baru",
    className: "border-blue-200 bg-blue-50 text-blue-800",
  },
  IN_PROGRESS: {
    label: "Diproses CS",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  RESOLVED: {
    label: "Selesai",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  CLOSED: {
    label: "Ditutup",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

export const CONSULTATION_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  NEW: {
    label: "Prospek Baru",
    className: "border-blue-200 bg-blue-50 text-blue-800",
  },
  CONTACTED: {
    label: "Sudah Dihubungi",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  PROPOSAL: {
    label: "Penawaran Terkirim",
    className: "border-violet-200 bg-violet-50 text-violet-800",
  },
  CLOSED: {
    label: "Selesai",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  QRIS: "QRIS Instan",
  VA: "Virtual Account",
  TRANSFER: "Transfer Bank",
};
