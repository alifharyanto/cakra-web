"use client";

import type {
  DigitalProductItem,
  FaqItem,
  PricingTier,
  TestimonialItem,
} from "@/src/data/cakraweb";
import type { PublicSiteSettings } from "@/src/lib/cms";
import { MotionConfig } from "framer-motion";
import { useRouter } from "next/navigation";
import { ClientMarqueeStats } from "./ClientMarqueeStats";
import { FaqSection } from "./FaqSection";
import { FeaturedDigitalProductsSection } from "./FeaturedDigitalProductsSection";
import { FloatingWhatsApp } from "./FloatingWhatsApp";
import { HeroSection } from "./HeroSection";
import { Navbar } from "./Navbar";
import { PreFooterAndFooter } from "./PreFooterAndFooter";
import { PricingFaqSection } from "./PricingFaqSection";
import { ScrollProgressBar } from "./ScrollProgressBar";
import { TestimonialsMarqueeSection } from "./TestimonialsMarqueeSection";

interface CakraWebAppProps {
  products?: DigitalProductItem[];
  pricingTiers?: (PricingTier & {
    isCustomLink?: boolean;
    checkoutPrice?: number;
  })[];
  faqs?: FaqItem[];
  testimonials?: TestimonialItem[];
  settings?: PublicSiteSettings;
}

export function CakraWebApp({
  products,
  pricingTiers,
  faqs,
  testimonials,
  settings,
}: CakraWebAppProps) {
  const router = useRouter();

  const startCheckout = async (
    itemType: "DIGITAL_PRODUCT" | "WEB_SERVICE",
    itemSlug: string
  ) => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemType, itemSlug }),
    });
    if (res.status === 401) {
      const next = itemType === "WEB_SERVICE" ? "/#harga" : "/produk-digital";
      router.push(`/auth/login?next=${encodeURIComponent(next)}`);
      return;
    }
    const data = await res.json();
    if (res.ok && data.redirectUrl) {
      router.push(data.redirectUrl);
    } else {
      alert(data.error || "Gagal memulai checkout. Pastikan Anda sudah login.");
    }
  };

  const waNumber = (settings?.whatsappNumber || "6281188804210").replace(
    /\D/g,
    ""
  );

  const openPackageWhatsapp = (tierSlug: string) => {
    const tier = pricingTiers?.find((t) => t.id === tierSlug);
    const label = tier
      ? `${tier.name} (${tier.priceLabel})`
      : tierSlug;
    const text = `Halo tim CakraWeb, saya tertarik memesan jasa pembuatan website paket *${label}*. Mohon info detail & estimasi pengerjaannya.`;
    window.open(
      `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const openConsultation = () => {
    router.push("/konsultasi");
  };

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main-content"
        className="skip-link fixed top-3 left-3 z-50 rounded-xl bg-[#8B1E2B] px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <ScrollProgressBar />
      <Navbar announcementText={settings?.announcementText} />

      <main id="main-content" tabIndex={-1} className="outline-none">
        <HeroSection onOpenConsultation={openConsultation} />
        <ClientMarqueeStats />
        <FeaturedDigitalProductsSection
          products={products}
          onBuy={(product) => startCheckout("DIGITAL_PRODUCT", product.id)}
        />
        <PricingFaqSection
          tiers={pricingTiers}
          onBuyPackage={openPackageWhatsapp}
          onOpenConsultation={openConsultation}
        />
        <TestimonialsMarqueeSection testimonials={testimonials} />
        <FaqSection faqs={faqs} onOpenConsultation={openConsultation} />
      </main>

      <PreFooterAndFooter
        onOpenConsultation={openConsultation}
        settings={settings}
      />
      <FloatingWhatsApp />
    </MotionConfig>
  );
}
