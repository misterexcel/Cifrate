"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CloudSun, Droplets, MapPin, RefreshCw, Sun, Wind } from "lucide-react";
import { PinPadModal } from "./PinPadModal";

interface CommuneWeather {
  name: string;
  temp: string;
  state: string;
}

interface ForecastDay {
  day: string;
  min: string;
  max: string;
  label: string;
}

interface LiveWeatherState {
  currentTemp: string;
  apparentTemp: string;
  condition: string;
  uvText: string;
  windText: string;
  humidityText: string;
  communes: CommuneWeather[];
  forecast: ForecastDay[];
}

const FALLBACK_WEATHER: LiveWeatherState = {
  currentTemp: "22°C",
  apparentTemp: "21°C",
  condition: "Cielo despejado",
  uvText: "UV 7 Alto",
  windText: "12 km/h SO",
  humidityText: "Humedad 38%",
  communes: [
    { name: "Santiago Centro", temp: "22°", state: "Despejado" },
    { name: "Providencia", temp: "21°", state: "Brisa suave" },
    { name: "Maipú", temp: "23°", state: "Soleado" },
    { name: "Puente Alto", temp: "20°", state: "Parcial" }
  ],
  forecast: [
    { day: "Hoy", min: "10°", max: "24°", label: "Despejado" },
    { day: "Mañana", min: "11°", max: "25°", label: "Soleado" },
    { day: "Pasado", min: "9°", max: "22°", label: "Parcial" },
    { day: "Día 4", min: "8°", max: "19°", label: "Nublado" }
  ]
};

function describeWmoCode(code: number): string {
  if (code === 0) return "Despejado";
  if (code <= 2) return "Parcial";
  if (code === 3) return "Nublado";
  if (code <= 48) return "Niebla";
  if (code <= 67) return "Lluvia";
  if (code <= 77) return "Nieve";
  if (code <= 82) return "Chubascos";
  return "Tormenta";
}

function formatDayName(isoDate: string, idx: number): string {
  if (idx === 0) return "Hoy";
  if (idx === 1) return "Mañana";
  try {
    const dt = new Date(`${isoDate}T12:00:00`);
    return dt.toLocaleDateString("es-CL", { weekday: "short" });
  } catch {
    return `Día ${idx + 1}`;
  }
}

export function WeatherFacade() {
  const [modalOpen, setModalOpen] = useState(false);
  const [weather, setWeather] = useState<LiveWeatherState>(FALLBACK_WEATHER);
  const [lastUpdated, setLastUpdated] = useState("En línea");
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchOpenMeteo = useCallback(async () => {
    try {
      const url =
        "https://api.open-meteo.com/v1/forecast?latitude=-33.4489&longitude=-70.6693&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max&timezone=America%2FSantiago&forecast_days=4";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
        daily?: {
          time?: string[];
          weather_code?: number[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          uv_index_max?: number[];
        };
      };

      const cur = data.current;
      const daily = data.daily;
      if (!cur || typeof cur.temperature_2m !== "number") return;

      const baseTemp = Math.round(cur.temperature_2m);
      const apparent = Math.round(cur.apparent_temperature ?? baseTemp);
      const condition = describeWmoCode(cur.weather_code ?? 0);
      const uvMax = Math.round(daily?.uv_index_max?.[0] ?? 6);
      const uvLabel = uvMax >= 8 ? "Muy Alto" : uvMax >= 6 ? "Alto" : "Moderado";

      const forecast: ForecastDay[] = (daily?.time ?? []).slice(0, 4).map((d, i) => ({
        day: formatDayName(d, i),
        min: `${Math.round(daily?.temperature_2m_min?.[i] ?? 10)}°`,
        max: `${Math.round(daily?.temperature_2m_max?.[i] ?? 22)}°`,
        label: describeWmoCode(daily?.weather_code?.[i] ?? 0)
      }));

      setWeather({
        currentTemp: `${baseTemp}°C`,
        apparentTemp: `${apparent}°C`,
        condition,
        uvText: `UV ${uvMax} ${uvLabel}`,
        windText: `${Math.round(cur.wind_speed_10m ?? 10)} km/h`,
        humidityText: `Humedad ${Math.round(cur.relative_humidity_2m ?? 40)}%`,
        communes: [
          { name: "Santiago Centro", temp: `${baseTemp}°`, state: condition },
          { name: "Providencia", temp: `${baseTemp - 1}°`, state: condition },
          { name: "Maipú", temp: `${baseTemp + 1}°`, state: condition },
          { name: "Puente Alto", temp: `${baseTemp - 2}°`, state: condition }
        ],
        forecast: forecast.length > 0 ? forecast : FALLBACK_WEATHER.forecast
      });

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      setLastUpdated(`${hh}:${mm} hrs`);
    } catch {
      // Fallback silencioso sin romper si la usuaria está sin conexión
    }
  }, []);

  useEffect(() => {
    void fetchOpenMeteo();
  }, [fetchOpenMeteo]);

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
    void fetchOpenMeteo();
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
                Región Metropolitana · {lastUpdated}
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
                {weather.currentTemp}
              </div>
              <p className="mt-1 text-sm text-slate-300">
                {weather.condition} · Sensación {weather.apparentTemp}
              </p>
            </div>
            <CloudSun className="h-16 w-16 text-amber-300" />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Sun className="h-4 w-4 text-amber-300" />
              <span>{weather.uvText}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Wind className="h-4 w-4 text-sky-300" />
              <span>{weather.windText}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Droplets className="h-4 w-4 text-cyan-300" />
              <span>{weather.humidityText}</span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Estaciones Comunas RM
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {weather.communes.map((item) => (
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
            {weather.forecast.map((row) => (
              <div
                key={row.day}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <span className="w-16 font-medium capitalize text-slate-200">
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

        <footer className="pb-4 text-center text-[11px] text-slate-500">
          Estación RM · Open-Meteo en vivo (toca 3 veces la tarjeta superior para opciones)
        </footer>
      </div>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </main>
  );
}
