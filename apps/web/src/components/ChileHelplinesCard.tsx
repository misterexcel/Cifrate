"use client";

import { PhoneCall } from "lucide-react";
import { CHILE_HELPLINES, GLOBAL_HELPLINES } from "@cifrate/shared";
import { useI18n } from "@/lib/i18n";

interface ChileHelplinesCardProps {
  compact?: boolean;
}

export function ChileHelplinesCard({ compact = false }: ChileHelplinesCardProps) {
  const { region, setRegion, t } = useI18n();
  const lines = region === "CL" ? CHILE_HELPLINES : GLOBAL_HELPLINES;

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            {region === "CL"
              ? t(
                  "Líneas Oficiales de Ayuda — Chile",
                  "Official Helplines — Chile"
                )
              : t(
                  "Líneas de Emergencia — Global",
                  "Emergency Helplines — Global"
                )}
          </h2>
          {!compact && (
            <p className="text-xs text-slate-400">
              {t(
                "Llamada directa en 1 toque (gratuita y confidencial según servicio)",
                "One-tap direct call (local emergency & crisis support)"
              )}
            </p>
          )}
        </div>

        <div className="inline-flex shrink-0 rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[10px] font-bold">
          <button
            type="button"
            onClick={() => setRegion("CL")}
            className={`rounded-md px-2 py-0.5 transition ${
              region === "CL"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            CL
          </button>
          <button
            type="button"
            onClick={() => setRegion("GLOBAL")}
            className={`rounded-md px-2 py-0.5 transition ${
              region === "GLOBAL"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Global
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {lines.map((line) => (
          <a
            key={line.code}
            href={line.telHref}
            className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-slate-800/80 px-3 py-2.5 transition hover:border-teal-400/60 hover:bg-slate-800 active:scale-[0.99]"
          >
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold text-teal-300">
                  {line.code}
                </span>
                <span className="truncate text-xs font-medium text-slate-200">
                  {line.name}
                </span>
              </div>
              {!compact && (
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                  {line.description}
                </p>
              )}
            </div>
            <PhoneCall className="h-4 w-4 shrink-0 text-teal-400" />
          </a>
        ))}
      </div>
    </section>
  );
}
