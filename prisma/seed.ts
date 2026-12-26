import bcrypt from "bcryptjs";
import crypto from "crypto";
import { PrismaClient, UserRole, AuthProvider } from "@prisma/client";
import {
  DIGITAL_PRODUCTS,
  PRICING_TIERS,
  FAQ_ITEMS,
  CLIENT_TESTIMONIALS,
  WHATSAPP_NUMBER,
} from "../src/data/cakraweb";
import { buildInstallTutorialTemplate } from "../src/lib/tutorials";

const prisma = new PrismaClient();

function makeClientCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.randomBytes(6);
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[b[i] % chars.length];
  return `CW/${out}`;
}

async function main() {
  console.log("Seeding & backfilling database CakraWeb ke TiDB...");

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@cakraweb.id";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminCakra2026!";
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      clientCode: makeClientCode(),
      name: "Admin CakraWeb",
      email: adminEmail,
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      authProvider: AuthProvider.LOCAL,
      phone: "081188804210",
      profileCompleted: true,
      emailVerified: new Date(),
    },
  });

  const demoClientEmail = "klien@nusalogistik.co.id";
  const demoClientHash = await bcrypt.hash("KlienCakra2026!", 12);

  const demoClient = await prisma.user.upsert({
    where: { email: demoClientEmail },
    update: {},
    create: {
      clientCode: makeClientCode(),
      name: "Hendra Wijaya",
      email: demoClientEmail,
      passwordHash: demoClientHash,
      role: UserRole.USER,
      authProvider: AuthProvider.LOCAL,
      phone: "081298765432",
      profileCompleted: true,
      emailVerified: new Date(),
    },
  });

  // Backfill clientCode untuk semua user yang belum punya
  const usersWithoutCode = await prisma.user.findMany({
    where: { clientCode: null },
  });
  for (const u of usersWithoutCode) {
    await prisma.user.update({
      where: { id: u.id },
      data: { clientCode: makeClientCode() },
    });
  }

  // Digital Products + tutorial instalasi default + source URL
  for (let i = 0; i < DIGITAL_PRODUCTS.length; i++) {
    const p = DIGITAL_PRODUCTS[i];
    const sourceUrl = `https://files.cakraweb.id/downloads/${p.id}.zip`;
    const tutorial = buildInstallTutorialTemplate("ZIP", p.name, sourceUrl);

    await prisma.digitalProduct.upsert({
      where: { slug: p.id },
      update: {
        sourceUrl,
        installTutorial: tutorial,
        description: p.summary,
      },
      create: {
        slug: p.id,
        name: p.name,
        category: p.category,
        priceNumber: p.priceNumber,
        priceLabel: p.price,
        summary: p.summary,
        description: p.summary,
        imageUrl: p.imageUrl,
        imageAlt: p.imageAlt,
        demoUrl: p.demoUrl,
        downloadUrl: sourceUrl,
        sourceType: "ZIP",
        sourceUrl,
        installTutorial: tutorial,
        includes: p.includes,
        isFeatured: i < 3,
        isActive: true,
        sortOrder: i + 1,
      },
    });
  }

  // Default Global Product Add-ons (bisa diubah/tambah/hapus dari Admin Dashboard)
  const existingAddons = await prisma.productAddon.count();
  if (existingAddons === 0) {
    await prisma.productAddon.createMany({
      data: [
        {
          productId: null,
          name: "Jasa Hosting Siap Pakai (Free Domain .web.id / .my.id)",
          description:
            "Kami bantu deploy ke server + aktivasi SSL HTTPS & domain gratis 1 tahun.",
          priceNumber: 250000,
          isActive: true,
          sortOrder: 1,
        },
        {
          productId: null,
          name: "Jasa Instalasi & Setup Database",
          description:
            "Tim teknis CakraWeb bantu pasang source code sampai siap dipakai di server Anda.",
          priceNumber: 150000,
          isActive: true,
          sortOrder: 2,
        },
        {
          productId: null,
          name: "Upgrade Domain .com (1 Tahun)",
          description: "Ganti ekstensi domain ke .com resmi atas nama bisnis Anda.",
          priceNumber: 220000,
          isActive: true,
          sortOrder: 3,
        },
      ],
    });
  }

  // Pricing Tiers with exact Midtrans QRIS checkoutPrice
  const tierCheckoutPrices: Record<string, { price: number; label: string }> = {
    "starter-umkm": { price: 550000, label: "Pembayaran Awal Starter UMKM" },
    business: { price: 1200000, label: "DP Awal 40% Paket Business" },
    "enterprise-custom": { price: 2500000, label: "Booking Fee Konsultasi & Blueprint" },
  };

  for (let i = 0; i < PRICING_TIERS.length; i++) {
    const t = PRICING_TIERS[i];
    const cp = tierCheckoutPrices[t.id] ?? {
      price: 550000,
      label: "Pembayaran Awal",
    };
    await prisma.pricingTier.upsert({
      where: { slug: t.id },
      update: {
        checkoutPrice: cp.price,
        checkoutLabel: cp.label,
      },
      create: {
        slug: t.id,
        name: t.name,
        target: t.target,
        priceLabel: t.priceLabel,
        checkoutPrice: cp.price,
        checkoutLabel: cp.label,
        periodNote: t.periodNote,
        popular: Boolean(t.popular),
        description: t.description,
        features: t.features,
        ctaLabel: t.ctaLabel,
        isCustomLink: t.id === "enterprise-custom",
        isActive: true,
        sortOrder: i + 1,
      },
    });
  }

  // FAQs
  for (let i = 0; i < FAQ_ITEMS.length; i++) {
    const f = FAQ_ITEMS[i];
    await prisma.faqItem.upsert({
      where: { slug: f.id },
      update: {},
      create: {
        slug: f.id,
        question: f.question,
        answer: f.answer,
        sortOrder: i + 1,
        isActive: true,
      },
    });
  }

  // Testimonials
  for (let i = 0; i < CLIENT_TESTIMONIALS.length; i++) {
    const item = CLIENT_TESTIMONIALS[i];
    await prisma.testimonial.upsert({
      where: { slug: item.id },
      update: {},
      create: {
        slug: item.id,
        initials: item.initials,
        avatarTone: item.avatarTone,
        name: item.name,
        roleCompany: item.roleCompany,
        quote: item.quote,
        sortOrder: i + 1,
        isActive: true,
      },
    });
  }

  // Site Settings
  const settings = [
    {
      key: "announcement_text",
      label: "Teks Banner Pengumuman Atas",
      value: "Konsultasi Pembuatan Website & Audit Gratis untuk Bisnis Indonesia",
    },
    {
      key: "whatsapp_number",
      label: "Nomor WhatsApp Resmi (tanpa +)",
      value: process.env.NEXT_PUBLIC_WA_NUMBER || WHATSAPP_NUMBER,
    },
    {
      key: "contact_email",
      label: "Email Resmi",
      value: "halo@cakraweb.id",
    },
    {
      key: "contact_phone",
      label: "Nomor Telepon Kantor",
      value: "+62 21 5098 4210 (Senin - Jumat, 09.00 - 18.00 WIB)",
    },
    {
      key: "office_address",
      label: "Alamat Kantor",
      value:
        "Menara Cakra Lt. 8, Jl. Jend. Sudirman Kav. 42, Jakarta Selatan 12190",
    },
  ];

  for (const s of settings) {
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // Ensure demoClient has a direct chat conversation ready
  const existingConv = await prisma.chatConversation.findUnique({
    where: { userId: demoClient.id },
  });
  if (!existingConv) {
    await prisma.chatConversation.create({
      data: {
        userId: demoClient.id,
        lastMessagePreview: "Halo Pak Hendra, tim CS siap membantu kapan saja.",
        lastSenderRole: "ADMIN",
        unreadForUser: 0,
        unreadForAdmin: 0,
        messages: {
          create: [
            {
              senderRole: "ADMIN",
              senderName: "CS CakraWeb",
              message:
                "Halo! Selamat datang di CS Langsung CakraWeb. Ada pertanyaan seputar produk digital atau proyek website Anda?",
            },
          ],
        },
      },
    });
  }

  console.log("Seed & backfill selesai!");
}

main()
  .catch((err) => {
    console.error("Gagal seed database:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
