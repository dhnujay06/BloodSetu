"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import type { SessionUser } from "@/types/database";

export interface NavItem {
  href: string;
  label: string;
}

export function DashboardShell({
  title,
  subtitle,
  roleLabel,
  user,
  navItems,
  children,
}: {
  title: string;
  subtitle: string;
  roleLabel: string;
  user: SessionUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">{roleLabel}</Badge>
            {user.is_demo_data && <Badge variant="warning">Demo Account</Badge>}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-[#172033] dark:text-white">{title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-sm font-semibold text-[#172033] dark:text-slate-100">{user.full_name}</p>
          <p className="text-xs text-slate-500">{user.email || user.mobile_number}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:self-start dark:border-slate-800 dark:bg-slate-900">
          <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#C62828] text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">{children}</main>
      </div>
    </div>
  );
}
