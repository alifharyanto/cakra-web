"use client";

import {
  DIGITAL_PRODUCTS,
  DIGITAL_PRODUCT_CATEGORIES,
  type DigitalProductCategory,
  type DigitalProductItem,
} from "@/src/data/cakraweb";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DigitalProductCard } from "./DigitalProductCard";
import { FloatingWhatsApp } from "./FloatingWhatsApp";
import { Navbar } from "./Navbar";
import { PreFooterAndFooter } from "./PreFooterAndFooter";
import { ScrollProgressBar } from "./ScrollProgressBar";

export function DigitalProductsPage({
  products,
}: {
  products?: DigitalProductItem[];
}) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] =
    useState<DigitalProductCategory>("Semua Produk");
  const [busyId, setBusyId] = useState<string | null>(null);
  const prefersReduced = useReducedMotion();

  const productList = products && products.length > 0 ? products : DIGITAL_PRODUCTS;

  const filteredProducts =
    activeCategory === "Semua Produk"
      ? productList
      : productList.filter((item) => item.category === activeCategory);

  const handleBuy = async (product: DigitalProductItem) => {
    setBusyId(product.id);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "DIGITAL_PRODUCT",
          itemSlug: product.id,
        }),
      });
      if (res.status === 401) {
        router.push("/auth/login?next=/produk-digital");
        return;
      }
      const data = await res.json();
      if (res.ok && data.redirectUrl) {
        router.push(data.redirectUrl);
      } else {
        alert(data.error || "Gagal membuat sesi checkout.");
      }
    } finally {
      setBusyId(null);
    }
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
      <Navbar />

      <main id="main-content" tabIndex={-1} className="bg-white outline-none">
        <section className="bg-white pt-14 pb-24 sm:pt-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-medium tracking-[0.03em] text-[#8B1E2B]">
                katalog produk siap pakai
              </p>
              <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#0F172A] sm:text-5xl">
                Produk Digital Siap Pakai
              </h1>
              <p className="mt-3 text-base text-[#475569]">
                Hemat waktu pengembangan dengan source code lengkap, tutorial
                instalasi, dan opsi add-on hosting siap pakai.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter kategori produk digital"
              className="mt-8 inline-flex flex-wrap gap-1.5 rounded-full bg-[#F8FAFC] p-1.5"
            >
              {DIGITAL_PRODUCT_CATEGORIES.map((category) => {
                const selected = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveCategory(category)}
                    className={`relative cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                      selected
                        ? "text-white"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="digital-product-pill"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-full bg-[#8B1E2B]"
                      />
                    )}
                    <span className="relative z-10">{category}</span>
                  </button>
                );
              })}
            </div>

            <motion.div
              layout={!prefersReduced}
              className={`mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 ${
                busyId ? "opacity-80 pointer-events-none" : ""
              }`}
            >
              <AnimatePresence mode="popLayout">
                {filteredProducts.map((product) => (
                  <motion.div
                    key={product.id}
                    layout={!prefersReduced}
                    initial={prefersReduced ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReduced ? undefined : { opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.24 }}
                    className="flex"
                  >
                    <DigitalProductCard product={product} onBuy={handleBuy} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </div>
        </section>
      </main>

      <PreFooterAndFooter onOpenConsultation={() => router.push("/konsultasi")} />
      <FloatingWhatsApp />
    </MotionConfig>
  );
}
