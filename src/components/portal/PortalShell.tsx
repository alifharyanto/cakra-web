"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  Database,
  ExternalLink,
  FilePlus2,
  FolderKanban,
  Headset,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/src/components/BrandMark";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { Dropdown } from "@/src/components/ui/dropdown";
import { ToastProvider } from "@/src/components/ui/toast";
import { Tooltip } from "@/src/components/ui/tooltip";
import { cn } from "@/src/lib/utils";

export interface PortalUser {
  id: string;
  clientCode: string | null;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  phone: string | null;
  avatarUrl: string | null;
  authProvider: "LOCAL" | "GOOGLE" | "BOTH";
  profileCompleted: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "chat";
}

const CLIENT_NAV: NavItem[] = [
  { label: "Ringkasan", href: "/dashboard", icon: LayoutDashboard },
  { label: "Proyek saya", href: "/dashboard/proyek", icon: FolderKanban },
  { label: "Pembelian", href: "/dashboard/pembelian", icon: ShoppingBag },
  { label: "Transaksi", href: "/dashboard/transaksi", icon: ReceiptText },
  { label: "CS langsung", href: "/dashboard/cs", icon: Headset, badgeKey: "chat" },
  { label: "Profil", href: "/dashboard/akun", icon: UserCog },
  { label: "Password", href: "/dashboard/akun/password", icon: KeyRound },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Ringkasan", href: "/admin", icon: LayoutDashboard },
  { label: "Proyek klien", href: "/admin/proyek", icon: FolderKanban },
  { label: "Transaksi", href: "/admin/transaksi", icon: ReceiptText },
  { label: "Tagihan", href: "/admin/tagihan", icon: FilePlus2 },
  { label: "Inbox CS", href: "/admin/cs", icon: Headset, badgeKey: "chat" },
  { label: "Konsultasi", href: "/admin/konsultasi", icon: Inbox },
  { label: "Produk digital", href: "/admin/produk", icon: Package },
  { label: "Paket harga", href: "/admin/paket", icon: Layers },
  { label: "Akun klien", href: "/admin/pengguna", icon: Users },
  { label: "Data bisnis", href: "/admin/bisnis", icon: Building2 },
  { label: "Konten situs", href: "/admin/cms", icon: MessageSquareQuote },
  { label: "Database", href: "/admin/database", icon: Database },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CW";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface PortalShellProps {
  mode: "client" | "admin";
  children: React.ReactNode;
}

function PortalShellInner({ mode, children }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PortalUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [bizLogo, setBizLogo] = useState<string | null>(null);
  const [bizName, setBizName] = useState("CakraWeb");

  const isChatRoute = pathname === "/dashboard/cs" || pathname === "/admin/cs";

  // Sync React icon state with the pre-paint dataset attribute (no visual width flicker)
  useEffect(() => {
    setCollapsed(document.documentElement.dataset.sidebar === "collapsed");
  }, []);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.sidebar = next ? "collapsed" : "expanded";
    try {
      localStorage.setItem("cakra_sidebar_collapsed", next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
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

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        if (!data.user) {
          router.replace(`/auth/login?next=${encodeURIComponent(pathname)}`);
          return;
        }
        if (
          mode === "client" &&
          !data.user.profileCompleted &&
          data.user.role !== "ADMIN"
        ) {
          router.replace(
            `/auth/register/form-detail?next=${encodeURIComponent(pathname)}`
          );
          return;
        }
        if (mode === "admin" && data.user.role !== "ADMIN") {
          router.replace("/dashboard");
          return;
        }
        setUser(data.user);
      } catch {
        router.replace("/auth/login");
      } finally {
        setLoading(false);
      }
    };
    loadMe();
  }, [mode, pathname, router]);

  useEffect(() => {
    if (!user) return;
    const poll = () => {
      fetch("/api/chat/unread", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setUnreadChat(Number(d.unread || 0)))
        .catch(() => {});
    };
    poll();
    const timer = setInterval(poll, 8000);
    return () => clearInterval(timer);
  }, [user, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const navItems = mode === "admin" ? ADMIN_NAV : CLIENT_NAV;
  const csHref = mode === "admin" ? "/admin/cs" : "/dashboard/cs";

  const isNavActive = (href: string) => {
    if (
      href === "/dashboard" ||
      href === "/admin" ||
      href === "/dashboard/akun"
    ) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[14px] text-[var(--ink-secondary)]">
        Memuat halaman...
      </div>
    );
  }

  return (
    <ToastProvider>
      <div
        className={cn(
          "flex flex-col bg-[var(--bg)] text-[var(--ink)]",
          isChatRoute ? "h-dvh overflow-hidden" : "min-h-dvh"
        )}
      >
        {/* Header 64px, menempel di atas, selebar layar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Link
              href={mode === "admin" ? "/admin" : "/dashboard"}
              className="inline-flex shrink-0 items-center rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <BrandMark
                logoUrl={bizLogo}
                businessName={bizName}
                variant="compact"
              />
            </Link>
            <Badge
              variant={mode === "admin" ? "default" : "secondary"}
              className="hidden sm:inline-flex"
            >
              {mode === "admin" ? "Admin" : "Klien"}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={csHref}
              aria-label={`Notifikasi CS${unreadChat > 0 ? `, ${unreadChat} belum dibaca` : ""}`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
            >
              <Bell className="h-4 w-4" />
              {unreadChat > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-[6px] bg-[var(--brand)] px-1 text-[10px] font-semibold leading-none tabular-nums text-white">
                  {unreadChat > 9 ? "9+" : unreadChat}
                </span>
              )}
            </Link>

            <Link
              href="/"
              className="hidden h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:inline-flex"
            >
              <span>Website</span>
              <ExternalLink className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
            </Link>

            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label="Menu akun"
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] py-1 pr-2.5 pl-1 text-[13px] font-medium text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--ink)] text-[11px] font-semibold text-white">
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden max-w-[120px] truncate md:inline">
                    {user.name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                </button>
              }
            >
              {(close) => (
                <div className="space-y-1">
                  <div className="border-b border-[var(--border)] px-3 py-2">
                    <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                      {user.name}
                    </p>
                    <p className="truncate text-[12px] text-[var(--ink-secondary)]">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/dashboard/akun"
                    role="menuitem"
                    onClick={close}
                    className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-[13px] text-[var(--ink)] hover:bg-[var(--bg)]"
                  >
                    <UserCog className="h-4 w-4 text-[var(--ink-secondary)]" />
                    <span>Profil</span>
                  </Link>
                  {user.role === "ADMIN" && (
                    <Link
                      href={mode === "admin" ? "/dashboard" : "/admin"}
                      role="menuitem"
                      onClick={close}
                      className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-[13px] text-[var(--ink)] hover:bg-[var(--bg)]"
                    >
                      <ShieldCheck className="h-4 w-4 text-[var(--brand)]" />
                      <span>
                        {mode === "admin" ? "Panel klien" : "Panel admin"}
                      </span>
                    </Link>
                  )}
                  <Link
                    href="/"
                    role="menuitem"
                    onClick={close}
                    className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-[13px] text-[var(--ink)] hover:bg-[var(--bg)] sm:hidden"
                  >
                    <ExternalLink className="h-4 w-4 text-[var(--ink-secondary)]" />
                    <span>Website</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      handleLogout();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Keluar</span>
                  </button>
                </div>
              )}
            </Dropdown>
          </div>
        </header>

        {/* Body below header: Floating pill sidebar + Content */}
        <div
          className={cn(
            "flex min-w-0 flex-1",
            isChatRoute && "min-h-0 overflow-hidden"
          )}
        >
          {/* Floating pill sidebar (desktop, NO logo inside) */}
          <div className="hidden shrink-0 p-4 pr-0 lg:flex">
            <aside
              aria-label="Navigasi utama"
              className="portal-sidebar sticky top-20 flex h-[calc(100dvh-96px)] flex-col rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-float)]"
            >
              <nav className="portal-scroll flex-1 space-y-1 overflow-y-auto overflow-x-visible py-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.href);
                  const hasBadge = item.badgeKey === "chat" && unreadChat > 0;

                  return (
                    <Tooltip
                      key={item.href}
                      label={item.label}
                      enabled={collapsed}
                    >
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        aria-label={item.label}
                        className={cn(
                          "sidebar-item relative flex h-10 w-full items-center gap-3 rounded-full px-3 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]",
                          active
                            ? "bg-[var(--ink)] text-white"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0",
                            active
                              ? "text-white"
                              : hasBadge
                              ? "text-[var(--brand)]"
                              : "text-[var(--ink-secondary)]"
                          )}
                        />
                        <span className="sidebar-label truncate">
                          {item.label}
                        </span>
                        {hasBadge && (
                          <span className="sidebar-badge-count ml-auto rounded-[6px] bg-[var(--brand)] px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-white">
                            {unreadChat > 99 ? "99+" : unreadChat}
                          </span>
                        )}
                      </Link>
                    </Tooltip>
                  );
                })}
              </nav>

              <div className="mt-2 border-t border-[var(--border)] pt-2">
                <Tooltip
                  label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
                  enabled={collapsed}
                >
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    aria-label={collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
                    aria-expanded={!collapsed}
                    className="sidebar-item flex h-10 w-full cursor-pointer items-center gap-3 rounded-full px-3 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                  >
                    {collapsed ? (
                      <PanelLeftOpen className="h-[18px] w-[18px] shrink-0" />
                    ) : (
                      <PanelLeftClose className="h-[18px] w-[18px] shrink-0" />
                    )}
                    <span className="sidebar-label truncate">Ciutkan</span>
                  </button>
                </Tooltip>
              </div>
            </aside>
          </div>

          {/* Mobile Drawer */}
          {mobileOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-zinc-950/40"
                onClick={() => setMobileOpen(false)}
              />
              <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-float)]">
                <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
                  <div className="flex items-center gap-2">
                    <BrandMark
                      logoUrl={bizLogo}
                      businessName={bizName}
                      variant="compact"
                    />
                    <Badge variant={mode === "admin" ? "default" : "secondary"}>
                      {mode === "admin" ? "Admin" : "Klien"}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Tutup menu"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <nav className="portal-scroll flex-1 space-y-1 overflow-y-auto p-3">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-10 items-center justify-between rounded-full px-3 text-[14px] font-medium transition-colors",
                          active
                            ? "bg-[var(--ink)] text-white"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                        )}
                      >
                        <span className="inline-flex items-center gap-3">
                          <Icon
                            className={cn(
                              "h-[18px] w-[18px] shrink-0",
                              active
                                ? "text-white"
                                : "text-[var(--ink-secondary)]"
                            )}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.badgeKey === "chat" && unreadChat > 0 && (
                          <span className="rounded-[6px] bg-[var(--brand)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none text-white">
                            {unreadChat > 99 ? "99+" : unreadChat}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>

                <div className="border-t border-[var(--border)] p-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={handleLogout}
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Keluar</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Main Content: max-w 1200px, padding 32px desktop / 16px mobile */}
          <main
            className={cn(
              "min-w-0 flex-1",
              isChatRoute && "flex min-h-0 flex-col overflow-hidden"
            )}
          >
            <div
              className={cn(
                "mx-auto w-full max-w-[1200px] p-4 lg:p-8",
                isChatRoute && "flex min-h-0 max-w-none flex-1 flex-col overflow-hidden lg:p-4"
              )}
            >
              {children}
            </div>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}

export function PortalShell(props: PortalShellProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[14px] text-[var(--ink-secondary)]">
          Memuat halaman...
        </div>
      }
    >
      <PortalShellInner {...props} />
    </Suspense>
  );
}
