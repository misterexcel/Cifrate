"use client";

import { useEffect } from "react";
import { LogOut } from "lucide-react";
import { triggerQuickExit } from "@/lib/quick-exit";
import { CifrateLogo } from "./CifrateLogo";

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
  return (
    <div className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-800/90 bg-slate-950/95 px-4 py-2.5 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <CifrateLogo size={22} />
        <span className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
          Cifrate · Espacio Protegido
        </span>
      </div>
      <button
        type="button"
        onClick={triggerQuickExit}
        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-500 active:scale-95"
        aria-label="Salida rápida a MeteoChile (tecla Escape)"
      >
        <LogOut className="h-3.5 w-3.5" />
        Salir rápido (Esc)
      </button>
    </div>
  );
}
