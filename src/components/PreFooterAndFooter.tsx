"use client";

import { FOOTER_COLUMNS } from "@/src/data/cakraweb";
import type { PublicBusinessProfile } from "@/src/lib/business";
import type { PublicSiteSettings } from "@/src/lib/cms";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "./BrandMark";

interface PreFooterAndFooterProps {
  onOpenConsultation: (context?: { source?: string }) => void;
  settings?: PublicSiteSettings;
}

export function PreFooterAndFooter({
  onOpenConsultation,
  settings,
}: PreFooterAndFooterProps) {
  const prefersReduced = useReducedMotion();
  const [biz, setBiz] = useState<PublicBusinessProfile | null>(null);
  const [year, setYear] = useState(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
    fetch("/api/business", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.business) setBiz(d.business);
      })
      .catch(() => {});
  }, []);

  const businessName = biz?.businessName || "CakraWeb";
  const legalName = biz?.legalName || businessName;
  const about =
    biz?.about ||
    "Agensi pengembangan website bisnis, toko online, dan aplikasi web kustom untuk mendorong pertumbuhan usaha Indonesia.";
  const email = biz?.email || settings?.contactEmail || "halo@cakraweb.id";
  const phone = biz?.phone || settings?.contactPhone || "+62 811 8880 4210";
  const address = biz?.address ?? settings?.officeAddress ?? "";
  const socials = [
    { label: "Instagram", href: biz?.instagram },
    { label: "Facebook", href: biz?.facebook },
    { label: "LinkedIn", href: biz?.linkedin },
    { label: "TikTok", href: biz?.tiktok },
    { label: "X / Twitter", href: biz?.twitter },
    { label: "YouTube", href: biz?.youtube },
  ].filter((s) => Boolean(s.href?.trim()));

  return (
    <>
      <section className="bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl bg-gradient-to-br from-[#8B1E2B] via-[#741622] to-[#5A1019] p-8 text-white shadow-xl sm:p-12 lg:px-14 lg:py-14"
          >
            <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <p className="text-sm font-semibold tracking-wide text-rose-200">
                  Konsultasi Proyek Tanpa Komitmen Awal
                </p>
                <h2 className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  Siap Meningkatkan Konversi dan Efisiensi Bisnis Lewat Website?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-rose-100 sm:text-base">
                  Diskusikan kebutuhan Anda bersama tim {businessName}. Dapatkan
                  rekomendasi solusi dan penawaran terukur dalam 1x24 jam kerja.
                </p>
              </div>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() =>
                  onOpenConsultation({ source: "Banner Pre-Footer" })
                }
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-7 py-4 text-sm font-semibold text-[#8B1E2B] shadow-md transition-colors hover:bg-[#FDF2F4]"
              >
                <span>Konsultasi Gratis</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] pt-14 pb-10">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="grid grid-cols-1 gap-10 pb-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Link href="/" className="inline-flex items-center">
                <BrandMark
                  logoUrl={biz?.logoUrl}
                  businessName={businessName}
                  variant="footer"
                />
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#475569]">
                {about}
              </p>

              <div className="mt-6 space-y-2.5 text-xs text-[#475569]">
                {address && (
                  <div className="flex items-start gap-2">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E2B]"
                      aria-hidden="true"
                    />
                    <span>{address}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Mail
                    className="h-4 w-4 shrink-0 text-[#8B1E2B]"
                    aria-hidden="true"
                  />
                  <a href={`mailto:${email}`} className="hover:text-[#8B1E2B]">
                    {email}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone
                    className="h-4 w-4 shrink-0 text-[#8B1E2B]"
                    aria-hidden="true"
                  />
                  <span>{phone}</span>
                </div>
              </div>

              {socials.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {socials.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[11px] font-semibold text-[#475569] transition-colors hover:border-[#8B1E2B]/40 hover:text-[#8B1E2B]"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.title}>
                  <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                    {col.title}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="text-sm text-[#475569] transition-colors hover:text-[#8B1E2B]"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#475569] sm:flex-row sm:items-center">
            <p>
              © {year} {legalName}. Hak cipta dilindungi.
            </p>
            <div className="flex items-center gap-5">
              <Link href="/produk-digital" className="hover:text-[#8B1E2B]">
                Produk Digital
              </Link>
              <Link href="/#faq" className="hover:text-[#8B1E2B]">
                FAQ &amp; Garansi
              </Link>
              <Link
                href="/konsultasi"
                className="font-semibold text-[#8B1E2B] hover:underline"
              >
                Hubungi Kami
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
