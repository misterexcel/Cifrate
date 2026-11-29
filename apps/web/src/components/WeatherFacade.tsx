"use client";

import { useRef, useState } from "react";
import { CloudSun, Droplets, MapPin, RefreshCw, Sun, Wind } from "lucide-react";
import { IosInstallBanner } from "./IosInstallBanner";
import { PinPadModal } from "./PinPadModal";

const COMMUNES = [
  { name: "Santiago Centro", temp: "22°", state: "Despejado" },
  { name: "Providencia", temp: "21°", state: "Brisa suave" },
  { name: "Maipú", temp: "23°", state: "Soleado" },
  { name: "Puente Alto", temp: "20°", state: "Nubosidad parcial" }
];

const FORECAST = [
  { day: "Hoy", min: "10°", max: "24°", label: "Despejado" },
  { day: "Mañana", min: "11°", max: "25°", label: "Soleado" },
  { day: "Lun", min: "9°", max: "22°", label: "Parcial" },
  { day: "Mar", min: "8°", max: "19°", label: "Nublado" }
];

export function WeatherFacade() {
  const [modalOpen, setModalOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("17:15 hrs");
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function registerSecretTrigger() {
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
    }

    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setModalOpen(true);
      return;
    }

    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 1200);
  }

  function handleRefreshWeather() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    setLastUpdated(`${hh}:${mm} hrs`);
    registerSecretTrigger();
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-950 via-slate-900 to-slate-950 px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-sky-400" />
            <div>
              <h1 className="text-base font-semibold tracking-tight">
                Clima Santiago
              </h1>
              <p className="text-xs text-slate-400">
                Región Metropolitana · Actualizado {lastUpdated}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshWeather}
            className="rounded-xl border border-slate-700/80 bg-slate-800/70 p-2 text-slate-300 transition hover:bg-slate-800 active:scale-95"
            aria-label="Actualizar pronóstico"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </header>

        <section
          onClick={registerSecretTrigger}
          className="cursor-pointer select-none rounded-3xl border border-sky-400/20 bg-gradient-to-br from-sky-500/20 via-slate-900/70 to-indigo-950/60 p-6 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-sky-300">
                Ahora en Santiago
              </span>
              <div className="mt-1 text-6xl font-light tracking-tighter text-white">
                22°C
              </div>
              <p className="mt-1 text-sm text-slate-300">
                Cielo despejado · Sensación 21°C
              </p>
            </div>
            <CloudSun className="h-16 w-16 text-amber-300" />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Sun className="h-4 w-4 text-amber-300" />
              <span>UV 7 Alto</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Wind className="h-4 w-4 text-sky-300" />
              <span>12 km/h SO</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Droplets className="h-4 w-4 text-cyan-300" />
              <span>Humedad 38%</span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Estaciones Comunas RM
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {COMMUNES.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="text-xs font-medium text-slate-300">
                  {item.name}
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-lg font-semibold text-white">
                    {item.temp}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {item.state}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Pronóstico Extendido
          </h2>
          <div className="divide-y divide-slate-800/80">
            {FORECAST.map((row) => (
              <div
                key={row.day}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <span className="w-16 font-medium text-slate-200">
                  {row.day}
                </span>
                <span className="text-slate-400">{row.label}</span>
                <span className="font-semibold text-slate-200">
                  {row.min} / {row.max}
                </span>
              </div>
            ))}
          </div>
        </section>

        <IosInstallBanner />

        <footer className="pb-4 text-center text-[11px] text-slate-500">
          Datos meteorológicos referenciales · Santiago, Chile (toca 3 veces la tarjeta superior para opciones de estación)
        </footer>
      </div>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </main>
  );
}
