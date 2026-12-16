"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Droplet,
  Menu,
  X,
  AlertCircle,
  Moon,
  Sun,
  Languages,
  LayoutDashboard,
  LogOut,
  UserPlus,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function resolvePrimaryDashboardPath(roles: string[]): string {
  if (roles.includes("super_admin")) return "/admin";
  if (roles.includes("blood_bank_admin") || roles.includes("hospital_admin")) return "/institution";
  if (roles.includes("donor")) return "/donor";
  return "/patient";
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t, darkMode, toggleDarkMode, user, refreshUser, toast } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: t("navHome") },
    { href: "/find-blood", label: t("navFindBlood") },
    { href: "/find-donors", label: t("navFindDonors") },
    { href: "/blood-banks", label: t("navBloodBanks") },
    { href: "/about", label: t("navAbout") },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
    toast({ title: "Logged out safely", type: "info" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C62828] text-white shadow-sm">
            <Droplet className="h-5 w-5 fill-white" />
          </div>
          <div className="leading-tight">
            <span className="text-lg font-extrabold tracking-tight text-[#172033] dark:text-white">
              Blood<span className="text-[#C62828]">Setu</span>
            </span>
            <p className="hidden text-[10px] font-medium text-slate-500 sm:block">{t("tagline")}</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname === item.href
                  ? "bg-red-50 text-[#C62828] dark:bg-red-950/50 dark:text-red-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#172033] dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "hi" : "en")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Switch Language (English / हिंदी)"
          >
            <Languages className="h-3.5 w-3.5" />
            {locale === "en" ? "हिंदी" : "EN"}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Toggle dark mode"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <Link href={resolvePrimaryDashboardPath(user.roles)}>
                <Button variant="outline" size="sm">
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  {t("navLogin")}
                </Button>
              </Link>
              <Link href="/register?role=donor">
                <Button variant="secondary" size="sm">
                  <UserPlus className="h-4 w-4" />
                  {t("navRegisterDonor")}
                </Button>
              </Link>
            </>
          )}

          <Link href="/patient/emergency-request">
            <Button size="sm" className="shadow-sm">
              <AlertCircle className="h-4 w-4" />
              {t("navEmergency")}
            </Button>
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-slate-700"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle mobile menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium",
                  pathname === item.href
                    ? "bg-red-50 text-[#C62828] dark:bg-red-950/40"
                    : "text-slate-700 dark:text-slate-200"
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "hi" : "en")}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            >
              {locale === "en" ? "भाषा: हिंदी" : "Language: English"}
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            >
              {darkMode ? "Light Mode" : "Dark Mode"}
            </button>
            {user ? (
              <>
                <Link href={resolvePrimaryDashboardPath(user.roles)} onClick={() => setMobileOpen(false)}>
                  <Button size="sm" variant="outline">
                    Dashboard
                  </Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" variant="outline">
                    {t("navLogin")}
                  </Button>
                </Link>
                <Link href="/register?role=donor" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" variant="secondary">
                    {t("navRegisterDonor")}
                  </Button>
                </Link>
              </>
            )}
            <Link href="/patient/emergency-request" onClick={() => setMobileOpen(false)} className="w-full">
              <Button className="w-full" size="sm">
                <AlertCircle className="h-4 w-4" />
                {t("navEmergency")}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
