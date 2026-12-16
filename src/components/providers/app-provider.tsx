"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { TRANSLATIONS, type SupportedLocale } from "@/lib/i18n/translations";
import type { SessionUser } from "@/types/database";

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: "success" | "error" | "info";
}

interface AppContextValue {
  locale: SupportedLocale;
  setLocale: (l: SupportedLocale) => void;
  t: (key: string) => string;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toast: (t: Omit<ToastMessage, "id">) => void;
  user: SessionUser | null;
  refreshUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: SessionUser | null;
}) {
  const [locale, setLocaleState] = useState<SupportedLocale>(initialUser?.preferred_language ?? "en");
  const [darkMode, setDarkMode] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [user, setUser] = useState<SessionUser | null>(initialUser);

  useEffect(() => {
    const savedLocale = localStorage.getItem("bloodsetu_locale") as SupportedLocale | null;
    if (savedLocale === "en" || savedLocale === "hi") setLocaleState(savedLocale);
    const savedTheme = localStorage.getItem("bloodsetu_theme");
    if (savedTheme === "dark") {
      setDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setLocale = useCallback((l: SupportedLocale) => {
    setLocaleState(l);
    localStorage.setItem("bloodsetu_locale", l);
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("bloodsetu_theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  const toast = useCallback((input: Omit<ToastMessage, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...input, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUser(json.user ?? null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  const t = useCallback(
    (key: string) => TRANSLATIONS[locale][key] ?? TRANSLATIONS.en[key] ?? key,
    [locale]
  );

  return (
    <AppContext.Provider
      value={{ locale, setLocale, t, darkMode, toggleDarkMode, toast, user, refreshUser }}
    >
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          >
            {item.type === "success" && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />}
            {item.type === "error" && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
            {item.type === "info" && <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />}
            <div className="flex-1 text-sm">
              <p className="font-semibold text-[#172033] dark:text-slate-100">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
              )}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== item.id))}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
