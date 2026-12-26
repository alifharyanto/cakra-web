"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { ArrowRight, ChevronDown, LayoutDashboard, LogIn, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./BrandMark";

interface NavbarProps {
  announcementText?: string;
  onOpenConsultation?: (context?: { source?: string; packageName?: string }) => void;
}

interface NavUser {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
}

type MegaMenuId = "produk";

interface MegaSubItem {
  title: string;
  description: string;
  href: string;
}

interface MegaCategory {
  id: string;
  label: string;
  items: MegaSubItem[];
}

const MEGA_MENUS: Record<
  MegaMenuId,
  { label: string; categories: MegaCategory[] }
> = {
  produk: {
    label: "Produk",
    categories: [
      {
        id: "penawaran-utama",
        label: "Dua Lini Utama",
        items: [
          {
            title: "Produk Digital",
            description:
              "Template website, sistem kasir, & kit siap pakai dengan akses full source code.",
            href: "/produk-digital",
          },
          {
            title: "Jasa Website",
            description:
              "Pembuatan website company profile, toko online, & aplikasi web kustom.",
            href: "/#harga",
          },
        ],
      },
      {
        id: "akses-cepat",
        label: "Akses Cepat",
        items: [
          {
            title: "Katalog Produk Digital",
            description:
              "CakraPOS, Starter Kit Toko Online QRIS, hingga Template Company Profile.",
            href: "/produk-digital",
          },
          {
            title: "Konsultasi Proyek",
            description:
              "Diskusikan kebutuhan website bisnis Anda langsung bersama tim kami.",
            href: "/konsultasi",
          },
        ],
      },
    ],
  },
};

export function Navbar({ announcementText }: NavbarProps) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MegaMenuId | null>(null);
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);
  const [user, setUser] = useState<NavUser | null>(null);
  const [bizLogo, setBizLogo] = useState<string | null>(null);
  const [bizName, setBizName] = useState("CakraWeb");

  const headerRef = useRef<HTMLElement | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
    fetch("/api/business", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.business) {
          setBizLogo(d.business.logoUrl || null);
          setBizName(d.business.businessName || "CakraWeb");
        }
      })
      .catch(() => {});
  }, []);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const isPastThreshold = latest > 40;
    if (isPastThreshold !== scrolled) {
      setScrolled(isPastThreshold);
    }
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const openMenu = (id: MegaMenuId) => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    if (activeMenu !== id) {
      setActiveCategoryIdx(0);
    }
    setActiveMenu(id);
  };

  const scheduleClose = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setActiveMenu(null);
    }, 150);
  };

  const currentMega = activeMenu ? MEGA_MENUS[activeMenu] : null;
  const currentCategory =
    currentMega?.categories[activeCategoryIdx] ?? currentMega?.categories[0];

  const dashboardHref = user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <header ref={headerRef} className="sticky top-0 z-40 w-full">
      {/* Top Announcement Bar */}
      <div className="border-b border-slate-200/80 bg-[#F8FAFC] px-4 py-2 text-center text-xs tracking-[0.015em] text-slate-600">
        <span>
          {announcementText ||
            "Konsultasi Pembuatan Website & Audit Gratis untuk Bisnis Indonesia"}{" "}
          •{" "}
        </span>
        <Link
          href="/konsultasi"
          className="font-semibold text-[#8B1E2B] hover:underline"
        >
          Konsultasi Sekarang →
        </Link>
      </div>

      {/* Clean Glass Navigation Bar */}
      <div
        onMouseLeave={scheduleClose}
        className={`relative transition-all duration-300 ${
          scrolled
            ? "bg-white/85 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)] backdrop-blur-md"
            : "bg-white/95"
        }`}
      >
        <div
          className={`mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-5 transition-all duration-300 sm:px-8 ${
            scrolled ? "h-16" : "h-20"
          }`}
        >
          {/* Left: Dynamic Business Logo (fixed size in code) */}
          <Link href="/" className="inline-flex items-center">
            <BrandMark logoUrl={bizLogo} businessName={bizName} variant="header" />
          </Link>

          {/* Center: Clean Nav Links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 rounded-full bg-[#F8FAFC] px-2 py-1 lg:flex"
          >
            <button
              type="button"
              aria-expanded={activeMenu === "produk"}
              onMouseEnter={() => openMenu("produk")}
              onClick={() =>
                activeMenu === "produk" ? setActiveMenu(null) : openMenu("produk")
              }
              className={`inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-4 text-sm font-medium tracking-[0.015em] transition-colors ${
                activeMenu === "produk"
                  ? "bg-white text-[#8B1E2B] shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <span>Produk</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  activeMenu === "produk" ? "rotate-180 text-[#8B1E2B]" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            <Link
              href="/#harga"
              onMouseEnter={() => setActiveMenu(null)}
              className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium tracking-[0.015em] text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
            >
              Harga
            </Link>

            <Link
              href="/konsultasi"
              onMouseEnter={() => setActiveMenu(null)}
              className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium tracking-[0.015em] text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
            >
              Konsultasi
            </Link>

            <Link
              href="/#faq"
              onMouseEnter={() => setActiveMenu(null)}
              className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium tracking-[0.015em] text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
            >
              FAQ
            </Link>
          </nav>

          {/* Right: Single clean button — Dashboard (if logged in) OR Login */}
          <div className="hidden items-center lg:flex">
            {user ? (
              <Link
                href={dashboardHref}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#8B1E2B] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6E1420]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <Link
                href="/auth/login"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#8B1E2B] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6E1420]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Login</span>
              </Link>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-[#0F172A] transition-colors hover:text-[#8B1E2B] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mega Menu Panel */}
        <AnimatePresence>
          {currentMega && currentCategory && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              onMouseEnter={() => {
                if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
              }}
              className="absolute inset-x-0 top-full hidden px-8 pt-2 lg:block"
            >
              <div className="mx-auto grid max-w-[1040px] grid-cols-12 overflow-hidden rounded-3xl bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.14)]">
                <div className="col-span-4 bg-[#FFF8F9] p-5">
                  <div className="space-y-1">
                    {currentMega.categories.map((cat, idx) => {
                      const selected = idx === activeCategoryIdx;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onMouseEnter={() => setActiveCategoryIdx(idx)}
                          onClick={() => setActiveCategoryIdx(idx)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold tracking-[0.01em] transition-colors ${
                            selected
                              ? "bg-white text-[#8B1E2B] shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          <span>{cat.label}</span>
                          <ArrowRight
                            className={`h-4 w-4 transition-opacity ${
                              selected ? "opacity-100" : "opacity-0"
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="col-span-8 bg-white p-6">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                    {currentCategory.items.map((sub) => (
                      <Link
                        key={sub.title}
                        href={sub.href}
                        onClick={() => setActiveMenu(null)}
                        className="group rounded-2xl p-3 transition-colors hover:bg-[#FFF8F9]"
                      >
                        <div className="font-heading text-sm font-semibold text-slate-900 group-hover:text-[#8B1E2B]">
                          {sub.title}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed tracking-[0.01em] text-slate-500">
                          {sub.description}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-nav-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden border-t border-[#E2E8F0] bg-white lg:hidden"
            >
              <nav
                aria-label="Navigasi seluler"
                className="mx-auto flex max-w-[1200px] flex-col gap-1 px-5 py-4 sm:px-8"
              >
                {[
                  { label: "Produk Digital", href: "/produk-digital" },
                  { label: "Harga Jasa Website", href: "/#harga" },
                  { label: "Konsultasi", href: "/konsultasi" },
                  { label: "FAQ", href: "/#faq" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#FDF2F4] hover:text-[#8B1E2B]"
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="mt-3 border-t border-[#E2E8F0] pt-4">
                  {user ? (
                    <Link
                      href={dashboardHref}
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#8B1E2B] px-4 text-sm font-semibold text-white"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      <span>Dashboard</span>
                    </Link>
                  ) : (
                    <Link
                      href="/auth/login"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#8B1E2B] px-4 text-sm font-semibold text-white"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Login</span>
                    </Link>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
