"use client";

import { Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface LanguageToggleProps {
  variant?: "light" | "dark";
}

export function LanguageToggle({ variant = "dark" }: LanguageToggleProps) {
  const { locale, setLocale } = useI18n();

  const containerClass =
    variant === "light"
      ? "inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-700"
      : "inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-slate-300";

  const activeClass =
    variant === "light"
      ? "bg-[#0B1220] text-white"
      : "bg-teal-600 text-white";

  return (
    <div className={containerClass} role="group" aria-label="Language">
      <Globe className="ml-1 h-3 w-3 opacity-70" />
      <button
        type="button"
        onClick={() => setLocale("es")}
        className={`rounded-full px-1.5 py-0.5 transition ${
          locale === "es" ? activeClass : "opacity-70 hover:opacity-100"
        }`}
      >
        ES
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-full px-1.5 py-0.5 transition ${
          locale === "en" ? activeClass : "opacity-70 hover:opacity-100"
        }`}
      >
        EN
      </button>
    </div>
  );
}
