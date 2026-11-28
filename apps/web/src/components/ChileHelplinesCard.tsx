"use client";

import { PhoneCall } from "lucide-react";
import { CHILE_HELPLINES } from "@cifrate/shared";

interface ChileHelplinesCardProps {
  compact?: boolean;
}

export function ChileHelplinesCard({ compact = false }: ChileHelplinesCardProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Líneas Oficiales de Ayuda — Chile
          </h2>
          {!compact && (
            <p className="text-xs text-slate-400">
              Llamada directa en 1 toque (gratuita y confidencial según servicio)
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {CHILE_HELPLINES.map((line) => (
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
