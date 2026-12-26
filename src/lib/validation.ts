import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(160),
  email: z.string().trim().email("Alamat email tidak valid").max(191),
  phone: z
    .string()
    .trim()
    .min(9, "Nomor WhatsApp wajib diisi (minimal 9 digit)")
    .max(40),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(128, "Password terlalu panjang"),
});

export const formDetailSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(160),
  email: z.string().trim().email("Alamat email tidak valid").max(191),
  phone: z
    .string()
    .trim()
    .min(9, "Nomor WhatsApp wajib diisi (minimal 9 digit)")
    .max(40),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Alamat email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(160),
  email: z.string().trim().email("Alamat email tidak valid").max(191),
  phone: z
    .string()
    .trim()
    .min(9, "Nomor WhatsApp minimal 9 digit")
    .max(40),
});

export const passwordUpdateSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(128),
});

export const orderCreateSchema = z.object({
  productId: z.string().trim().optional(),
  productSlug: z.string().trim().optional(),
  itemTitle: z.string().trim().min(2).max(220).optional(),
  itemCategory: z.string().trim().max(80).optional(),
  amount: z.number().int().positive().optional(),
  customerName: z.string().trim().min(2, "Nama lengkap wajib diisi").max(160),
  customerEmail: z.string().trim().email("Email pengiriman tidak valid").max(191),
  customerPhone: z.string().trim().max(40).optional().or(z.literal("")),
  paymentMethod: z.enum(["QRIS", "VA", "TRANSFER"]).default("QRIS"),
  notes: z.string().trim().max(1000).optional(),
});

export const checkoutCreateSchema = z.object({
  itemType: z.enum(["DIGITAL_PRODUCT", "WEB_SERVICE"]),
  itemSlug: z.string().trim().min(1).max(120),
});

export const checkoutPaySchema = z.object({
  selectedAddonIds: z.array(z.string().trim()).optional(),
  websiteName: z.string().trim().max(160).optional(),
  projectDescription: z.string().trim().max(3000).optional(),
  contactName: z.string().trim().max(160).optional(),
  contactEmail: z.string().trim().email("Email tidak valid").max(191).optional().or(z.literal("")),
  contactWhatsapp: z.string().trim().max(40).optional(),
});

export const consultationCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(160),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  email: z.string().trim().email("Email bisnis tidak valid").max(191),
  whatsapp: z.string().trim().min(9, "Nomor WhatsApp minimal 9 digit").max(40),
  projectType: z.string().trim().min(1).max(160),
  source: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const chatMessageSchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong").max(3000),
});

export const ticketCreateSchema = z.object({
  subject: z.string().trim().min(4, "Subjek minimal 4 karakter").max(200),
  category: z.enum(["GENERAL", "BILLING", "TECHNICAL", "CUSTOM"]).default("GENERAL"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  message: z.string().trim().min(2, "Pesan wajib diisi").max(3000),
});

export const ticketMessageSchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong").max(3000),
});

export const productSchema = z.object({
  slug: z.string().trim().min(2).max(120).optional(),
  name: z.string().trim().min(2, "Nama produk wajib diisi").max(200),
  category: z.string().trim().min(2).max(80),
  priceNumber: z.coerce.number().int().min(0, "Harga tidak boleh negatif"),
  priceLabel: z.string().trim().min(1).max(64).optional(),
  summary: z.string().trim().min(5, "Ringkasan wajib diisi").max(2000),
  description: z.string().trim().max(6000).optional().or(z.literal("")),
  imageUrl: z.string().trim().min(1, "Gambar produk wajib diunggah").max(512),
  imageAlt: z.string().trim().min(2).max(255),
  demoUrl: z.string().trim().url("URL demo tidak valid").max(512),
  downloadUrl: z.string().trim().max(512).optional().or(z.literal("")),
  sourceType: z.enum(["ZIP", "GITHUB"]).default("ZIP"),
  sourceUrl: z.string().trim().max(512).optional().or(z.literal("")),
  installTutorial: z.string().trim().max(8000).optional().or(z.literal("")),
  includes: z.array(z.string().trim().min(1)).default([]),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});

export const productAddonSchema = z.object({
  productId: z.string().trim().nullable().optional(),
  name: z.string().trim().min(2, "Nama opsi tambahan wajib diisi").max(160),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  priceNumber: z.coerce.number().int().min(0, "Harga tidak boleh negatif"),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});

export const pricingTierSchema = z.object({
  slug: z.string().trim().min(2).max(120).optional(),
  name: z.string().trim().min(2, "Nama paket wajib diisi").max(120),
  target: z.string().trim().min(2).max(200),
  priceLabel: z.string().trim().min(1).max(100),
  checkoutPrice: z.coerce.number().int().min(1000, "Harga checkout minimal Rp 1.000").default(550000),
  checkoutLabel: z.string().trim().min(2).max(100).default("Pembayaran Awal"),
  periodNote: z.string().trim().min(1).max(160),
  popular: z.boolean().default(false),
  description: z.string().trim().min(5).max(1500),
  features: z.array(z.string().trim().min(1)).default([]),
  ctaLabel: z.string().trim().min(2).max(100),
  isCustomLink: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});

export const faqSchema = z.object({
  slug: z.string().trim().optional(),
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(5).max(3000),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const testimonialSchema = z.object({
  slug: z.string().trim().optional(),
  initials: z.string().trim().min(1).max(8),
  avatarTone: z.enum(["maroon", "dark"]).default("maroon"),
  name: z.string().trim().min(2).max(120),
  roleCompany: z.string().trim().min(2).max(180),
  quote: z.string().trim().min(5).max(2000),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const projectSchema = z.object({
  code: z.string().trim().max(64).optional(),
  userId: z.string().trim().min(1, "Pilih klien"),
  title: z.string().trim().min(3).max(200),
  websiteName: z.string().trim().max(160).optional().or(z.literal("")),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  contactName: z.string().trim().max(160).optional().or(z.literal("")),
  contactEmail: z.string().trim().max(191).optional().or(z.literal("")),
  contactWhatsapp: z.string().trim().max(40).optional().or(z.literal("")),
  picName: z.string().trim().max(120).optional().or(z.literal("")),
  packageName: z.string().trim().min(2).max(160),
  domain: z.string().trim().max(191).optional().or(z.literal("")),
  status: z
    .enum(["DISCOVERY", "DESIGN", "DEVELOPMENT", "REVIEW", "LIVE", "MAINTENANCE"])
    .default("DISCOVERY"),
  summarySentence: z.string().trim().max(240).optional().or(z.literal("")),
  scheduleConfirmed: z.boolean().optional(),
  workflowSteps: z.array(z.string().trim().min(1).max(60)).min(2).max(12).optional(),
  currentStepIndex: z.coerce.number().int().min(0).max(20).optional(),
  demoUrl: z.string().trim().max(512).optional().or(z.literal("")),
  finalUrl: z.string().trim().max(512).optional().or(z.literal("")),
  completeProject: z.boolean().optional(),
  actionRequired: z.boolean().optional(),
  actionTitle: z.string().trim().max(160).optional().or(z.literal("")),
  actionDescription: z.string().trim().max(1000).optional().or(z.literal("")),
  actionCtaLabel: z.string().trim().max(60).optional().or(z.literal("")),
  actionCtaUrl: z.string().trim().max(512).optional().or(z.literal("")),
  estimatedDays: z.coerce.number().int().min(0).max(365).nullable().optional(),
  dueDate: z.string().optional().or(z.literal("")),
});

export const projectTaskCreateSchema = z.object({
  stage: z.enum(["DISCOVERY", "DESIGN", "DEVELOPMENT", "REVIEW", "LIVE"]),
  title: z.string().trim().min(2, "Judul tugas minimal 2 karakter").max(200),
});

export const projectTaskPatchSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  isCompleted: z.boolean().optional(),
  stage: z.enum(["DISCOVERY", "DESIGN", "DEVELOPMENT", "REVIEW", "LIVE"]).optional(),
});

export const projectUpdateCreateSchema = z.object({
  body: z.string().trim().min(2, "Isi update minimal 2 karakter").max(4000),
  attachmentUrl: z.string().trim().max(512).optional().or(z.literal("")).nullable(),
  attachmentName: z.string().trim().max(200).optional().or(z.literal("")).nullable(),
  isInternal: z.boolean().default(false),
});

export const clientProjectUpdateSchema = z.object({
  websiteName: z.string().trim().min(2, "Nama website minimal 2 karakter").max(160),
  description: z.string().trim().min(5, "Deskripsi proyek minimal 5 karakter").max(4000),
  contactName: z.string().trim().min(2).max(160),
  contactEmail: z.string().trim().email("Email kontak tidak valid").max(191),
  contactWhatsapp: z.string().trim().min(9, "Nomor WhatsApp minimal 9 digit").max(40),
});
