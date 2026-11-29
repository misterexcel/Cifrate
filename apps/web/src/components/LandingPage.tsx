"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  EyeOff,
  FileLock2,
  Fingerprint,
  Lock,
  ShieldCheck,
  Smartphone,
  Users
} from "lucide-react";
import type { T3MetricsResponse } from "@cifrate/shared";
import { apiClient } from "@/lib/api-client";
import { getSessionToken } from "@/lib/session";
import { ChileHelplinesCard } from "./ChileHelplinesCard";
import { CifrateLogo } from "./CifrateLogo";
import { IosInstallBanner } from "./IosInstallBanner";
import { PinPadModal } from "./PinPadModal";

const PILLARS = [
  {
    icon: Users,
    color: "text-teal-300 bg-teal-500/15 border-teal-500/30",
    title: "Círculo de Guardianas (did:t3n)",
    description:
      "Cada contacto de confianza genera su propio DID soberano y recibe una credencial verificable registrada en enclaves Terminal 3."
  },
  {
    icon: Compass,
    color: "text-amber-300 bg-amber-500/15 border-amber-500/30",
    title: "Trayecto Seguro «Acompáñame»",
    description:
      "Temporizador de 15, 30 o 60 minutos vigilado por servidor. Si expira sin confirmación o ingresas tu PIN de coacción, escala automáticamente."
  },
  {
    icon: FileLock2,
    color: "text-indigo-300 bg-indigo-500/15 border-indigo-500/30",
    title: "Bóveda Forense E2EE",
    description:
      "Fotos y audios cifrados en RAM (AES-256-GCM) sin pasar por la galería. Su hash SHA-256 y timestamp se sellan con recibo Merkle."
  },
  {
    icon: EyeOff,
    color: "text-sky-300 bg-sky-500/15 border-sky-500/30",
    title: "Camuflaje Opcional y Coacción",
    description:
      "Activa en Ajustes la fachada «Clima Santiago» (Open-Meteo en vivo) o «Calculadora», más PIN de coacción silencioso y Salida Rápida."
  }
];

const STEPS = [
  {
    num: "01",
    title: "Crea tu identidad soberana",
    body: "Sin contraseñas ni PII obligatoria. Defines un PIN normal y un PIN de coacción distinto; tu did:t3n se provisiona en T3N."
  },
  {
    num: "02",
    title: "Arma tu Círculo de Confianza",
    body: "Invita de 3 a 5 guardianas con enlaces únicos de 24 hrs. Cada una crea su did:t3n y queda autorizada en el enclave."
  },
  {
    num: "03",
    title: "Protección y evidencia verificable",
    body: "Activa simulacros seguros (SIMULATION) o emergencias reales (REAL/DURESS), inicia trayectos Acompáñame y sella pruebas forenses."
  }
];

export function LandingPage() {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [metrics, setMetrics] = useState<T3MetricsResponse | null>(null);

  useEffect(() => {
    void apiClient
      .getT3Metrics()
      .then((res) => setMetrics(res))
      .catch(() => {
        // Silenciar si backend dormido o sin red en carga inicial
      });
  }, []);

  function handleEnterApp() {
    if (getSessionToken()) {
      router.push("/vault");
      return;
    }
    setModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-teal-500/30">
      {/* Fondo ambiental sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(20,184,166,0.18),rgba(15,23,42,0.4)_55%,transparent)]"
      />

      {/* Navbar superior */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="transition hover:opacity-90">
            <CifrateLogo size={34} showWordmark />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
            <a href="#pilares" className="transition hover:text-white">
              Arquitectura
            </a>
            <a href="#como-funciona" className="transition hover:text-white">
              Cómo funciona
            </a>
            <a href="#chile" className="transition hover:text-white">
              Ayuda Chile
            </a>
            <Link
              href="/vault/impact"
              className="inline-flex items-center gap-1 text-teal-300 transition hover:text-teal-200"
            >
              <BarChart3 className="h-3.5 w-3.5" /> Tracción T3
            </Link>
          </nav>

          <button
            type="button"
            onClick={handleEnterApp}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-teal-500/20 transition hover:bg-teal-400 active:scale-95"
          >
            Entrar a la App
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl space-y-16 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Cómputo Confidencial Terminal 3 · Santiago, Chile
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Seguridad personal soberana,{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-300 to-sky-400 bg-clip-text text-transparent">
                evidencia cifrada y apoyo real
              </span>{" "}
              en un toque.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              <strong>Cifrate</strong> protege trayectos diarios, resguarda pruebas
              digitales cifradas E2EE en memoria y permite activar alertas
              silenciosas bajo coacción dentro de enclaves hardware{" "}
              <span className="text-teal-300">TEE (T3N)</span> — sin exponer
              llaves privadas ni archivos en claro.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleEnterApp}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-teal-500/25 transition hover:brightness-110 active:scale-95"
              >
                <Fingerprint className="h-4 w-4" />
                Abrir Cifrate
              </button>

              <Link
                href="/vault/impact"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
              >
                <BarChart3 className="h-4 w-4 text-sky-400" />
                Ver Métricas T3 en Vivo
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Zero-Plaintext DB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Web · iPhone PWA · Android APK
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Camuflaje Opcional
              </span>
            </div>
          </div>

          {/* Panel derecho: Telemetría en vivo + Estado TEE */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <CifrateLogo size={36} />
                  <div>
                    <div className="text-xs font-bold text-white">
                      Enclave T3N Verificable
                    </div>
                    <div className="text-[11px] text-emerald-400">
                      {metrics?.t3Runtime.ready
                        ? `En línea · ${metrics.t3Runtime.env}`
                        : "Conectado a T3N Testnet"}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                  <Lock className="h-3 w-3" /> TEE LIVE
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">DIDs Únicos</div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {metrics ? metrics.uniqueDidsTotal : "—"}
                  </div>
                  <div className="text-[10px] text-teal-300">
                    Usuarias + Guardianas
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Operaciones Enclave
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {metrics ? metrics.totalTelemetryOps : "—"}
                  </div>
                  <div className="text-[10px] text-sky-300">
                    Contrato Rust WASM
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Evidencias Selladas
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {metrics ? metrics.sealedEvidencesCount : "—"}
                  </div>
                  <div className="text-[10px] text-indigo-300">
                    AES-256-GCM + SHA-256
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Saldo Ledger T3N
                  </div>
                  <div className="mt-1 truncate text-lg font-extrabold text-emerald-300">
                    {metrics?.t3LiveLedger
                      ? Number(metrics.t3LiveLedger.availableTokens).toFixed(1)
                      : "LIVE"}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Tokens disponibles
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleEnterApp}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-teal-500/40 bg-teal-500/10 py-3 text-xs font-bold text-teal-200 transition hover:bg-teal-500/20"
              >
                Iniciar Onboarding o Desbloquear con PIN
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Banner discreto para Safari iOS */}
        <IosInstallBanner />

        {/* Pilares */}
        <section id="pilares" className="space-y-6">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-wider text-teal-400 uppercase">
              Diseñada para escenarios reales
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Cuatro capas de defensa sin fricción
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 transition hover:border-slate-700"
                >
                  <div
                    className={`inline-flex rounded-2xl border p-3 ${item.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Cómo funciona */}
        <section
          id="como-funciona"
          className="rounded-3xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8"
        >
          <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold tracking-wider text-sky-400 uppercase">
                Flujo Soberano
              </span>
              <h2 className="mt-1 text-2xl font-bold text-white">
                En marcha en menos de 60 segundos
              </h2>
            </div>
            <button
              type="button"
              onClick={handleEnterApp}
              className="inline-flex items-center gap-1.5 self-start rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-teal-300 transition hover:bg-slate-700"
            >
              Probar ahora en modo SIMULATION
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((st) => (
              <div
                key={st.num}
                className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5"
              >
                <span className="font-mono text-xs font-bold text-teal-400">
                  PASO {st.num}
                </span>
                <h3 className="mt-2 text-sm font-bold text-white">{st.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {st.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Recursos Chile + Multiplataforma */}
        <section id="chile" className="grid gap-6 lg:grid-cols-2">
          <ChileHelplinesCard />

          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-300 uppercase">
                <Smartphone className="h-4 w-4" /> Web · iPhone · Android
              </div>
              <h3 className="text-lg font-bold text-white">
                Camuflaje opcional cuando tú decidas activarlo
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                Por defecto entras directo a <strong>Cifrate</strong>. Si en
                algún momento necesitas ocultar la aplicación en tu teléfono,
                entra a <strong>Ajustes</strong> y activa la fachada{" "}
                <strong>Clima Santiago</strong> (pronóstico real Open-Meteo) o{" "}
                <strong>Calculadora</strong> (desbloqueo directo con tu PIN +{" "}
                <code>=</code>).
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleEnterApp}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
              >
                Ingresar a mi Bóveda
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <Link
                href="/vault/impact"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-slate-500"
              >
                Dashboard DoraHacks T3
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        Cifrate · Seguridad Personal en Terminal 3 TEE · Santiago de Chile
      </footer>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
