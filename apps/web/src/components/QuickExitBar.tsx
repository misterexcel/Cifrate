"use client";

import { useEffect } from "react";
import { LogOut } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { triggerQuickExit } from "@/lib/quick-exit";
import { CifrateLogo } from "./CifrateLogo";
import { LanguageToggle } from "./LanguageToggle";

export function QuickExitListener(): null {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        triggerQuickExit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return null;
}

export function QuickExitBar() {
  const { t } = useI18n();

  return (
    <div className="sticky top-0 z-50 flex items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-950/95 px-4 py-2.5 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2">
        <CifrateLogo size={22} />
        <span className="truncate text-xs font-semibold tracking-wide text-slate-200 uppercase">
          {t("Cifrate · Espacio Protegido", "Cifrate · Protected Space")}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <LanguageToggle variant="dark" />
        <button
          type="button"
          onClick={triggerQuickExit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-500 active:scale-95"
          aria-label={t(
            "Salida rápida a MeteoChile (tecla Escape)",
            "Quick Exit (Escape key)"
          )}
        >
          <LogOut className="h-3.5 w-3.5" />
          {t("Salir rápido (Esc)", "Quick Exit (Esc)")}
        </button>
      </div>
    </div>
  );
}
