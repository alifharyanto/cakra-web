import { WHATSAPP_NUMBER } from "@/src/data/cakraweb";
import { isDatabaseConfigured, prisma } from "./prisma";

export interface PublicBusinessProfile {
  businessName: string;
  legalName: string;
  about: string;
  email: string;
  phone: string;
  whatsappDigits: string;
  address: string;
  logoUrl: string | null;
  instagram: string;
  facebook: string;
  linkedin: string;
  tiktok: string;
  twitter: string;
  youtube: string;
}

export function normalizeWhatsappDigits(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return WHATSAPP_NUMBER;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export const DEFAULT_BUSINESS_PROFILE: PublicBusinessProfile = {
  businessName: "CakraWeb",
  legalName: "PT Cakra Digital Nusantara",
  about:
    "Agensi pengembangan website bisnis, toko online, dan aplikasi web kustom untuk mendorong pertumbuhan usaha Indonesia.",
  email: "halo@cakraweb.id",
  phone: process.env.NEXT_PUBLIC_WA_NUMBER || WHATSAPP_NUMBER,
  whatsappDigits: normalizeWhatsappDigits(
    process.env.NEXT_PUBLIC_WA_NUMBER || WHATSAPP_NUMBER
  ),
  address: "",
  logoUrl: null,
  instagram: "",
  facebook: "",
  linkedin: "",
  tiktok: "",
  twitter: "",
  youtube: "",
};

export async function getBusinessProfile(): Promise<PublicBusinessProfile> {
  if (!isDatabaseConfigured()) return DEFAULT_BUSINESS_PROFILE;
  try {
    const row = await prisma.businessProfile.findUnique({
      where: { id: "default" },
    });
    if (!row) return DEFAULT_BUSINESS_PROFILE;
    return {
      businessName: row.businessName || DEFAULT_BUSINESS_PROFILE.businessName,
      legalName: row.legalName || row.businessName || DEFAULT_BUSINESS_PROFILE.legalName,
      about: row.about || DEFAULT_BUSINESS_PROFILE.about,
      email: row.email || DEFAULT_BUSINESS_PROFILE.email,
      phone: row.phone || DEFAULT_BUSINESS_PROFILE.phone,
      whatsappDigits: normalizeWhatsappDigits(row.phone),
      address: row.address || "",
      logoUrl: row.logoUrl || null,
      instagram: row.instagram || "",
      facebook: row.facebook || "",
      linkedin: row.linkedin || "",
      tiktok: row.tiktok || "",
      twitter: row.twitter || "",
      youtube: row.youtube || "",
    };
  } catch {
    return DEFAULT_BUSINESS_PROFILE;
  }
}
