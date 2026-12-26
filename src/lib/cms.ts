import {
  CLIENT_TESTIMONIALS,
  DIGITAL_PRODUCTS,
  FAQ_ITEMS,
  PRICING_TIERS,
  WHATSAPP_NUMBER,
  type DigitalProductCategory,
  type DigitalProductItem,
  type FaqItem,
  type PricingTier,
  type TestimonialItem,
} from "@/src/data/cakraweb";
import { isDatabaseConfigured, prisma } from "./prisma";

export interface PublicSiteSettings {
  announcementText: string;
  whatsappNumber: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
}

export interface CmsDigitalProduct extends DigitalProductItem {
  dbId?: string;
  description?: string | null;
  sourceType?: "ZIP" | "GITHUB";
  isFeatured: boolean;
  isActive: boolean;
  downloadUrl?: string | null;
}

export interface CmsPricingTier extends PricingTier {
  dbId?: string;
  checkoutPrice?: number;
  checkoutLabel?: string;
  isCustomLink?: boolean;
}

const DEFAULT_SETTINGS: PublicSiteSettings = {
  announcementText:
    "Konsultasi Pembuatan Website & Audit Gratis untuk Bisnis Indonesia",
  whatsappNumber: process.env.NEXT_PUBLIC_WA_NUMBER || WHATSAPP_NUMBER,
  contactEmail: "halo@cakraweb.id",
  contactPhone: "+62 21 5098 4210 (Senin - Jumat, 09.00 - 18.00 WIB)",
  officeAddress:
    "Menara Cakra Lt. 8, Jl. Jend. Sudirman Kav. 42, Jakarta Selatan 12190",
};

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v)).filter(Boolean);
  }
  return [];
}

function defaultCheckoutPrice(slug: string): number {
  if (slug === "starter-umkm") return 550000;
  if (slug === "business") return 3000000;
  return 1000000;
}

export async function getPublicCmsData(): Promise<{
  source: "database" | "fallback";
  products: CmsDigitalProduct[];
  pricingTiers: CmsPricingTier[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  settings: PublicSiteSettings;
}> {
  const fallback = {
    source: "fallback" as const,
    products: DIGITAL_PRODUCTS.map((p, i) => ({
      ...p,
      isFeatured: i < 3,
      isActive: true,
    })),
    pricingTiers: PRICING_TIERS.map((t) => ({
      ...t,
      checkoutPrice: defaultCheckoutPrice(t.id),
      checkoutLabel: "Pembayaran Awal",
      isCustomLink: t.id === "enterprise-custom",
    })),
    faqs: FAQ_ITEMS,
    testimonials: CLIENT_TESTIMONIALS,
    settings: DEFAULT_SETTINGS,
  };

  if (!isDatabaseConfigured()) {
    return fallback;
  }

  try {
    const [products, tiers, faqs, testimonials, settingsRows] =
      await Promise.all([
        prisma.digitalProduct.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        }),
        prisma.pricingTier.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.faqItem.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.testimonial.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.siteSetting.findMany(),
      ]);

    const settingsMap = new Map(settingsRows.map((s) => [s.key, s.value]));

    return {
      source: "database",
      products:
        products.length > 0
          ? products.map((p) => ({
              id: p.slug,
              dbId: p.id,
              name: p.name,
              category: p.category as Exclude<
                DigitalProductCategory,
                "Semua Produk"
              >,
              price: p.priceLabel,
              priceNumber: p.priceNumber,
              summary: p.summary,
              description: p.description,
              sourceType: p.sourceType,
              imageUrl: p.imageUrl,
              imageAlt: p.imageAlt,
              demoUrl: p.demoUrl,
              downloadUrl: p.sourceUrl || p.downloadUrl,
              includes: toStringArray(p.includes),
              isFeatured: p.isFeatured,
              isActive: p.isActive,
            }))
          : fallback.products,
      pricingTiers:
        tiers.length > 0
          ? tiers.map((t) => ({
              id: t.slug,
              dbId: t.id,
              name: t.name,
              target: t.target,
              priceLabel: t.priceLabel,
              checkoutPrice: t.checkoutPrice,
              checkoutLabel: t.checkoutLabel,
              periodNote: t.periodNote,
              popular: t.popular,
              description: t.description,
              features: toStringArray(t.features),
              ctaLabel: t.ctaLabel,
              isCustomLink: t.isCustomLink,
            }))
          : fallback.pricingTiers,
      faqs:
        faqs.length > 0
          ? faqs.map((f) => ({
              id: f.slug,
              question: f.question,
              answer: f.answer,
            }))
          : fallback.faqs,
      testimonials:
        testimonials.length > 0
          ? testimonials.map((item) => ({
              id: item.slug,
              initials: item.initials,
              avatarTone: item.avatarTone === "dark" ? "dark" : "maroon",
              name: item.name,
              roleCompany: item.roleCompany,
              quote: item.quote,
            }))
          : fallback.testimonials,
      settings: {
        announcementText:
          settingsMap.get("announcement_text") ||
          DEFAULT_SETTINGS.announcementText,
        whatsappNumber:
          settingsMap.get("whatsapp_number") || DEFAULT_SETTINGS.whatsappNumber,
        contactEmail:
          settingsMap.get("contact_email") || DEFAULT_SETTINGS.contactEmail,
        contactPhone:
          settingsMap.get("contact_phone") || DEFAULT_SETTINGS.contactPhone,
        officeAddress:
          settingsMap.get("office_address") || DEFAULT_SETTINGS.officeAddress,
      },
    };
  } catch {
    return fallback;
  }
}
