"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";

const DISMISS_KEY = "clima_ios_install_dismissed";

interface IosInstallBannerProps {
  variant?: "dark" | "light";
}

export function IosInstallBanner({ variant = "dark" }: IosInstallBannerProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") {
        return;
      }
    } catch {
      // Ignorar si el almacenamiento local está restringido
    }

    const ua = window.navigator.userAgent;
    const isIosDevice =
      /iPhone|iPad|iPod/i.test(ua) ||
      (window.navigator.platform === "MacIntel" &&
        window.navigator.maxTouchPoints > 1);

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      Boolean(nav.standalone) ||
      window.matchMedia("(display-mode: standalone)").matches;

    if (isIosDevice && !isStandalone) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  const isLight = variant === "light";

  return (
    <aside
      aria-label="Acceso rápido en iPhone"
      className={
        isLight
          ? "flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-sm"
          : "flex items-start justify-between gap-3 rounded-2xl border border-sky-500/25 bg-slate-900/90 p-3.5 text-xs text-slate-300 shadow-lg"
      }
    >
      <div className="flex items-start gap-2.5">
        <Share
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isLight ? "text-teal-700" : "text-sky-400"
          }`}
        />
        <p className="leading-relaxed">
          Instala{" "}
          <strong className={isLight ? "text-slate-900" : "text-slate-100"}>
            Cifrate
          </strong>{" "}
          en tu iPhone: toca{" "}
          <span
            className={`font-semibold ${
              isLight ? "text-teal-700" : "text-sky-300"
            }`}
          >
            Compartir
          </span>{" "}
          y luego{" "}
          <span
            className={`font-semibold ${
              isLight ? "text-teal-700" : "text-sky-300"
            }`}
          >
            Agregar a inicio
          </span>{" "}
          para abrirla a pantalla completa sin dejar rastro en App Store.
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Cerrar aviso"
        className={
          isLight
            ? "rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            : "rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
        }
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </aside>
  );
}
