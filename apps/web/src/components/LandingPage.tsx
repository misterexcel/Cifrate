"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calculator,
  Check,
  CloudSun,
  Compass,
  Download,
  HeartHandshake,
  Home,
  Layers,
  Lock,
  Phone,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  X
} from "lucide-react";
import {
  CHILE_HELPLINES,
  GLOBAL_HELPLINES,
  type T3MetricsResponse
} from "@cifrate/shared";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { getSessionToken, saveSandboxSession } from "@/lib/session";
import { IosInstallBanner } from "./IosInstallBanner";
import { LanguageToggle } from "./LanguageToggle";
import { PinPadModal } from "./PinPadModal";

type PhoneTab = "vault" | "journey" | "camouflage";

export function LandingPage() {
  const router = useRouter();
  const { t, region, setRegion } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);
  const [startingSandbox, setStartingSandbox] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<T3MetricsResponse | null>(null);
  const [phoneTab, setPhoneTab] = useState<PhoneTab>("vault");
  const [simMode, setSimMode] = useState<"SIMULATION" | "REAL">("SIMULATION");
  const [disguisePreview, setDisguisePreview] = useState<"clima" | "calc">(
    "clima"
  );
  const helplines = region === "CL" ? CHILE_HELPLINES : GLOBAL_HELPLINES;

  const comparisonRows = [
    {
      aspect: t(
        "Si alguien revisa tu teléfono",
        "If someone inspects your phone"
      ),
      traditional: t(
        "Ícono obvio de pánico o botón rojo expuesto en pantalla.",
        "Obvious panic icon or red emergency button exposed on screen."
      ),
      cifrate: t(
        "Camuflaje opcional en Ajustes (Clima en vivo o Calculadora) + iPhone PWA sin historial en App Store.",
        "Optional disguise in Settings (Live Weather or Calculator) + iPhone PWA with zero App Store history."
      )
    },
    {
      aspect: t(
        "Si te obligan a desbloquear o cancelar",
        "If forced to unlock or cancel"
      ),
      traditional: t(
        "Cancelar detiene la alerta; no hay protección bajo coacción.",
        "Canceling stops the alert; zero protection under physical coercion."
      ),
      cifrate: t(
        "PIN de Coacción (DURESS): simula cierre o pantalla normal mientras escala silenciosamente en el enclave TEE.",
        "Duress PIN: displays an innocent decoy screen while silently escalating inside the TEE enclave."
      )
    },
    {
      aspect: t(
        "Fotos, audios y bitácoras de respaldo",
        "Photos, audio & incident logs"
      ),
      traditional: t(
        "Se guardan en la galería del teléfono o en servidores en claro.",
        "Saved to the phone gallery or stored unencrypted on servers."
      ),
      cifrate: t(
        "Cifrado AES-256-GCM en RAM (sin galería), persistencia E2EE y descifrado pericial local.",
        "In-RAM AES-256-GCM encryption (no gallery trace), E2EE persistence, and local decryption."
      )
    },
    {
      aspect: t(
        "Validez ante denuncia o auditoría",
        "Forensic & audit verifiability"
      ),
      traditional: t(
        "Capturas sueltas fáciles de impugnar sin cadena de custodia.",
        "Loose screenshots easy to challenge without chain of custody."
      ),
      cifrate: t(
        "Certificado PDF/JSON con Merkle Root en enclave T3N y verificador público Zero-Knowledge en /verify.",
        "Printable PDF/JSON certificate with T3N Merkle Root and public Zero-Knowledge verifier at /verify."
      )
    }
  ];

  const ecosystemSpaces = [
    {
      icon: ShieldCheck,
      badge: t("Flagship · Hasta 5 guardianas", "Flagship · Up to 5 guardians"),
      title: t("Protección Personal", "Personal Protection"),
      description: t(
        "Camuflaje opcional, PIN de Coacción, trayectos Acompáñame, bóveda forense E2EE y alertas silenciosas por WhatsApp.",
        "Optional disguise, Duress PIN, monitored journeys, E2EE forensic vault, and silent WhatsApp alerts."
      ),
      accent: "text-rose-700 bg-rose-50 border-rose-200"
    },
    {
      icon: HeartHandshake,
      badge: t("Hasta 15 miembros", "Up to 15 members"),
      title: t("Familia y Amigos", "Family & Friends"),
      description: t(
        "Check-ins en 1 toque («Llegué bien»), avisos privados y credenciales verificables para tu red cercana.",
        "One-tap check-ins («Arrived safely»), private announcements, and verifiable credentials for loved ones."
      ),
      accent: "text-amber-700 bg-amber-50 border-amber-200"
    },
    {
      icon: Home,
      badge: t("QR grupal · Hasta 100", "Group QR · Up to 100"),
      title: t("Vecinos y Comunidades", "Neighbors & Communities"),
      description: t(
        "Onboarding por QR reutilizable y alertas barriales selladas en TEE con trazabilidad did:t3n anti-spam.",
        "Reusable group QR onboarding and TEE-sealed neighborhood alerts with anti-spam did:t3n traceability."
      ),
      accent: "text-sky-700 bg-sky-50 border-sky-200"
    },
    {
      icon: Trophy,
      badge: t("QR grupal · Hasta 250", "Group QR · Up to 250"),
      title: t("Clubes Deportivos y DAOs", "Sports Clubs & DAOs"),
      description: t(
        "Carnet de socio en T3 Verify, comunicados oficiales, actas selladas en TEE y votaciones internas verificables.",
        "T3 Verify membership badges, official notices, TEE-sealed meeting minutes, and verifiable polls."
      ),
      accent: "text-emerald-800 bg-emerald-50 border-emerald-200"
    },
    {
      icon: Building2,
      badge: t("Próximamente · Fase 4", "Coming Next · Phase 4"),
      title: t("Empresas & Cumplimiento", "Enterprise & Compliance"),
      description: t(
        "DID organizacional, seguridad en terreno, actas y canal de denuncias confidencial anónimo verificable (ref. Ley Karin).",
        "Organizational DID, field-safety check-ins, governance, and verifiable anonymous whistleblowing channel."
      ),
      accent: "text-indigo-700 bg-indigo-50 border-indigo-200"
    }
  ];

  const scenarios = [
    {
      num: "01",
      tag: t("Trayectos nocturnos", "Night commutes"),
      title: t("Vuelta a casa vigilada", "Monitored trip home"),
      description: t(
        "Activas «Acompáñame» por 15, 30 o 60 minutos antes de subir a un transporte o caminar. Si el reloj vence sin tu check-in, el watchdog del servidor escala automáticamente.",
        "Start «Accompany Me» for 15, 30, or 60 minutes before commuting. If the timer expires without check-in, the server watchdog escalates automatically."
      )
    },
    {
      num: "02",
      tag: t("Coacción física", "Physical coercion"),
      title: t("Desbloqueo silencioso sin delatarte", "Silent decoy unlock"),
      description: t(
        "Si alguien te exige abrir la app o terminar el trayecto, ingresas tu PIN de Coacción. Visualmente todo luce resuelto, pero el agente TEE notifica en segundo plano.",
        "If forced to unlock or end a trip, enter your Duress PIN. The UI appears completely normal while the TEE agent silently alerts your circle."
      )
    },
    {
      num: "03",
      tag: t("Comunidades y prueba", "Communities & custody"),
      title: t("Espacios con QR y evidencia sellada", "QR spaces & sealed custody"),
      description: t(
        "Desde clubes o juntas de vecinos con QR grupal hasta bitácoras y audios cifrados en RAM con certificado PDF/JSON verificable públicamente en /verify.",
        "From clubs and neighborhoods onboarding via group QR to in-RAM encrypted audio/logs with printable PDF/JSON certificates verifiable at /verify."
      )
    }
  ];

  useEffect(() => {
    void apiClient
      .getT3Metrics()
      .then((res) => setMetrics(res))
      .catch(() => {
        // Silenciar si backend dormido o sin conectividad inicial
      });
  }, []);

  function handleEnterApp() {
    if (getSessionToken()) {
      router.push("/vault");
      return;
    }
    setModalOpen(true);
  }

  async function handleStartSandbox() {
    setSandboxError(null);
    setStartingSandbox(true);
    try {
      const res = await apiClient.startGuardianSandbox();
      saveSandboxSession(res.didT3n, res.sessionToken);
      router.push("/vault/guardian?demo=1");
    } catch (err) {
      setSandboxError(
        err instanceof Error
          ? err.message
          : t(
              "No se pudo iniciar el Modo Demo. Intenta nuevamente.",
              "Could not start Demo Mode. Please try again."
            )
      );
    } finally {
      setStartingSandbox(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0B1220] selection:bg-teal-700 selection:text-white">
      {/* Franja utilitaria superior — Líneas 1 toque (CL / Global) */}
      <div className="bg-[#0B1220] text-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] sm:px-6">
          <div className="flex items-center gap-2 font-medium text-slate-300">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            <span>
              {metrics?.t3Runtime.ready
                ? t(
                    `Enclave T3N operativo (${metrics.t3Runtime.env})`,
                    `T3N Enclave live (${metrics.t3Runtime.env})`
                  )
                : t(
                    "Red Terminal 3 Testnet · Global",
                    "Terminal 3 Testnet · Global"
                  )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-slate-400">
              {region === "CL"
                ? t("Ayuda inmediata Chile:", "Chile Emergency:")
                : t("Ayuda inmediata Global:", "Global Emergency:")}
            </span>
            {helplines.map((line) => (
              <a
                key={line.code}
                href={line.telHref}
                className="inline-flex items-center gap-1 font-mono font-semibold text-white transition hover:text-emerald-300"
              >
                <Phone className="h-3 w-3 text-emerald-400" />
                {line.code}
                <span className="hidden font-sans font-normal text-slate-400 md:inline">
                  ({line.name.split(" ")[0]})
                </span>
              </a>
            ))}
            <button
              type="button"
              onClick={() => setRegion(region === "CL" ? "GLOBAL" : "CL")}
              className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:border-teal-400 hover:text-white"
            >
              {region === "CL" ? "CL ⇄ Global" : "Global ⇄ CL"}
            </button>
          </div>
        </div>
      </div>

      {/* Navbar editorial */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#F7F7F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/cifrate-social-light.png"
              alt="Cifrate"
              className="h-9 w-9 rounded-xl border border-slate-200 bg-white object-cover shadow-sm"
            />
            <div className="leading-none">
              <span className="block text-base font-extrabold tracking-tight text-[#0B1220]">
                Cifrate
              </span>
              <span className="block text-[10px] font-semibold tracking-wider text-teal-800 uppercase">
                {t("Ecosistema Soberano", "Sovereign Ecosystem")}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-600 lg:flex">
            <a href="#ecosistema" className="transition hover:text-[#0B1220]">
              {t("Ecosistema", "Ecosystem")}
            </a>
            <a href="#por-que" className="transition hover:text-[#0B1220]">
              {t("Por qué Cifrate", "Why Cifrate")}
            </a>
            <a href="#enclave" className="transition hover:text-[#0B1220]">
              {t("Enclave T3", "Terminal 3 TEE")}
            </a>
            <Link href="/verify" className="transition hover:text-[#0B1220]">
              {t("Verificar Sello", "Verify Seal")}
            </Link>
            <Link
              href="/vault/impact"
              className="inline-flex items-center gap-1 text-teal-800 transition hover:text-teal-600"
            >
              {t("Tracción T3", "T3 Traction")}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageToggle variant="light" />
            <button
              type="button"
              onClick={handleEnterApp}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B1220] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-95"
            >
              {t("Entrar a Cifrate", "Launch Cifrate")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* HERO EDITORIAL ASIMÉTRICO */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Columna narrativa */}
            <div className="space-y-7 lg:col-span-7">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-300/80 bg-white px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-slate-700 shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-teal-600" />
                {t(
                  "Ecosistema Soberano · Protección, Familia, Vecinos y Clubes/DAOs",
                  "Sovereign Ecosystem · Protection, Family, Neighbors & Clubs/DAOs"
                )}
              </div>

              <h1 className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#0B1220] sm:text-5xl lg:text-[3.5rem]">
                {t("Seguridad que no deja rastro. ", "Safety without a trace. ")}
                <span className="italic text-teal-800">
                  {t(
                    "Evidencia y círculos que nadie puede borrar.",
                    "Evidence and circles no one can erase."
                  )}
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {t(
                  "Ecosistema de confianza verificable nacido en Chile para el mundo: resguardo personal ante riesgo o coacción, acompañamiento de trayectos, bóveda E2EE en RAM y espacios verificados para familia, vecinos, clubes y DAOs sobre ",
                  "Global verifiable-trust ecosystem born in Chile: personal safety under duress, live journey check-ins, in-RAM E2EE forensic vault, and verified spaces for families, neighbors, clubs, and DAOs powered by "
                )}
                <span className="font-semibold text-[#0B1220]">Terminal 3</span>.
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleEnterApp}
                  className="inline-flex items-center gap-2.5 rounded-full bg-teal-800 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:bg-teal-700 active:scale-95"
                >
                  {t("Abrir la aplicación", "Open App")}
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={startingSandbox}
                  onClick={() => void handleStartSandbox()}
                  className="inline-flex items-center gap-2 rounded-full border border-sky-600/40 bg-sky-50 px-6 py-3.5 text-sm font-bold text-sky-900 shadow-sm transition hover:bg-sky-100 active:scale-95 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-sky-700" />
                  {startingSandbox
                    ? t("Preparando Sandbox...", "Preparing Sandbox...")
                    : t("Probar Modo Demo / Sandbox", "Try Demo / Sandbox Mode")}
                </button>

                <Link
                  href="/vault/impact"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#0B1220] transition hover:border-slate-400 hover:bg-slate-50"
                >
                  <BarChart3 className="h-4 w-4 text-teal-700" />
                  {t("Ver métricas T3 en vivo", "Live T3 Metrics")}
                </Link>
              </div>

              {sandboxError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
                  {sandboxError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <a
                  href="https://github.com/misterexcel/Cifrate/releases/latest"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-[#0B1220]"
                >
                  <Download className="h-3.5 w-3.5 text-teal-700" />
                  {t("Descargar Android APK v2.0", "Download Android APK v2.0")}
                </a>
                <span className="text-slate-300">·</span>
                <Link
                  href="/verify"
                  className="font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-[#0B1220]"
                >
                  {t(
                    "Verificar sello forense (/verify)",
                    "Verify forensic seal (/verify)"
                  )}
                </Link>
              </div>

              {/* Prueba social / garantías técnicas concisas */}
              <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
                <div>
                  <div className="font-mono text-xl font-bold text-[#0B1220] sm:text-2xl">
                    {metrics ? metrics.uniqueDidsTotal : "did:t3n"}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {t(
                      "Identidades soberanas verificadas",
                      "Verified sovereign identities"
                    )}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-[#0B1220] sm:text-2xl">
                    AES-256
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {t(
                      "Cifrado en RAM sin galería",
                      "In-RAM encryption, no gallery"
                    )}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-teal-800 sm:text-2xl">
                    {t("0 rastros", "0 trace")}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {t(
                      "Sin historial App Store en iOS",
                      "Zero App Store history on iOS"
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Columna derecha: Simulador interactivo de teléfono real */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div className="w-full max-w-[340px] rounded-[2.75rem] border-[7px] border-[#0B1220] bg-[#0B1220] p-2.5 shadow-[0_30px_70px_-15px_rgba(11,18,32,0.35)]">
                {/* Notch / Dynamic Island */}
                <div className="mx-auto mb-2.5 flex h-5 w-24 items-center justify-center rounded-full bg-black">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-700" />
                </div>

                {/* Pantalla interna del teléfono */}
                <div className="overflow-hidden rounded-[2rem] bg-slate-950 text-slate-100">
                  {/* Selector de vista interactiva */}
                  <div className="grid grid-cols-3 gap-1 border-b border-slate-800 bg-slate-900/90 p-1.5 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setPhoneTab("vault")}
                      className={`rounded-xl py-1.5 transition ${
                        phoneTab === "vault"
                          ? "bg-teal-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t("Bóveda", "Vault")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhoneTab("journey")}
                      className={`rounded-xl py-1.5 transition ${
                        phoneTab === "journey"
                          ? "bg-amber-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t("Acompáñame", "Journey")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhoneTab("camouflage")}
                      className={`rounded-xl py-1.5 transition ${
                        phoneTab === "camouflage"
                          ? "bg-sky-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t("Camuflaje", "Disguise")}
                    </button>
                  </div>

                  {/* Contenido simulado según tab */}
                  {phoneTab === "vault" && (
                    <div className="space-y-3.5 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <img
                            src="/brand/cifrate-social-light.png"
                            alt=""
                            className="h-6 w-6 rounded-md bg-white object-cover"
                          />
                          <span className="text-xs font-bold text-white">
                            {t("Espacio Protegido", "Protected Space")}
                          </span>
                        </div>
                        <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          {t("Salir (Esc)", "Exit (Esc)")}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-slate-400">
                            {t("MODO AGENTE TEE", "TEE AGENT MODE")}
                          </span>
                          <div className="inline-flex rounded-lg bg-slate-950 p-0.5">
                            <button
                              type="button"
                              onClick={() => setSimMode("SIMULATION")}
                              className={`rounded-md px-2 py-0.5 font-bold ${
                                simMode === "SIMULATION"
                                  ? "bg-sky-600 text-white"
                                  : "text-slate-400"
                              }`}
                            >
                              SIM
                            </button>
                            <button
                              type="button"
                              onClick={() => setSimMode("REAL")}
                              className={`rounded-md px-2 py-0.5 font-bold ${
                                simMode === "REAL"
                                  ? "bg-rose-600 text-white"
                                  : "text-slate-400"
                              }`}
                            >
                              REAL
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleEnterApp}
                          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold text-white transition ${
                            simMode === "SIMULATION"
                              ? "bg-sky-600 hover:bg-sky-500"
                              : "bg-rose-600 hover:bg-rose-500"
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {simMode === "SIMULATION"
                            ? t("Probar Simulacro TEE", "Run TEE Drill")
                            : t("Activar Alerta Real", "Trigger Real Alert")}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                          <Users className="h-3.5 w-3.5 text-teal-400" />
                          <div className="mt-1 font-semibold text-white">
                            {t("Espacios QR", "QR Spaces")}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            did:t3n + VC
                          </div>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                          <Lock className="h-3.5 w-3.5 text-indigo-400" />
                          <div className="mt-1 font-semibold text-white">
                            {t("Bóveda E2EE", "E2EE Vault")}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {t("Sello Merkle", "Merkle Seal")}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {phoneTab === "journey" && (
                    <div className="space-y-3.5 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                          <Compass className="h-4 w-4" />{" "}
                          {t("Trayecto Activo", "Active Journey")}
                        </span>
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          Watchdog 15s
                        </span>
                      </div>

                      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 py-4 text-center">
                        <div className="font-mono text-3xl font-bold text-white">
                          14:32
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {t(
                            "Escala automáticamente si expira",
                            "Auto-escalates upon timeout"
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3 text-[11px]">
                        <div className="flex items-center justify-between text-slate-300">
                          <span>{t("PIN Normal", "Normal PIN")}</span>
                          <span className="text-emerald-400">
                            {t("Cierra seguro", "Closes safely")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-300">
                          <span>{t("PIN de Coacción", "Duress PIN")}</span>
                          <span className="text-amber-300">
                            {t("Simula OK · Alerta TEE", "Decoy OK · TEE Alert")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {phoneTab === "camouflage" && (
                    <div className="space-y-3 p-4">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-400">
                          {t("FACHADA OPCIONAL", "OPTIONAL DISGUISE")}
                        </span>
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => setDisguisePreview("clima")}
                            className={`rounded-md px-2 py-0.5 font-semibold ${
                              disguisePreview === "clima"
                                ? "bg-sky-600 text-white"
                                : "bg-slate-900 text-slate-400"
                            }`}
                          >
                            {t("Clima", "Weather")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDisguisePreview("calc")}
                            className={`rounded-md px-2 py-0.5 font-semibold ${
                              disguisePreview === "calc"
                                ? "bg-teal-600 text-white"
                                : "bg-slate-900 text-slate-400"
                            }`}
                          >
                            Calc
                          </button>
                        </div>
                      </div>

                      {disguisePreview === "clima" ? (
                        <div className="rounded-2xl border border-sky-500/20 bg-gradient-to-br from-sky-950 to-slate-900 p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-[10px] text-sky-300 uppercase">
                                Santiago · Open-Meteo
                              </div>
                              <div className="text-3xl font-light text-white">
                                22°C
                              </div>
                              <div className="text-[11px] text-slate-300">
                                {t("Despejado · UV Alto", "Clear · High UV")}
                              </div>
                            </div>
                            <CloudSun className="h-10 w-10 text-amber-300" />
                          </div>
                          <p className="mt-3 border-t border-white/10 pt-2 text-[10px] text-slate-400">
                            {t(
                              "Toca 3 veces para abrir acceso PIN",
                              "Triple-tap to open PIN keypad"
                            )}
                          </p>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
                          <div className="mb-2 flex items-center justify-between text-[10px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Calculator className="h-3 w-3" />{" "}
                              {t("Estándar", "Standard")}
                            </span>
                            <span className="font-mono text-base text-white">
                              ••••
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-xs">
                            {[
                              "7",
                              "8",
                              "9",
                              "÷",
                              "4",
                              "5",
                              "6",
                              "×",
                              "1",
                              "2",
                              "3",
                              "="
                            ].map((k) => (
                              <span
                                key={k}
                                className={`rounded-lg py-1.5 ${
                                  k === "="
                                    ? "bg-teal-600 font-bold text-white"
                                    : "bg-slate-800 text-slate-200"
                                }`}
                              >
                                {k}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 text-[10px] text-slate-400">
                            {t(
                              "PIN + «=» desbloquea Cifrate",
                              "PIN + «=» unlocks Cifrate"
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border-t border-slate-800/80 bg-slate-900/60 px-4 py-2.5 text-center text-[10px] text-slate-400">
                    {t("Vista previa interactiva", "Interactive preview")} ·{" "}
                    <button
                      type="button"
                      onClick={handleEnterApp}
                      className="font-semibold text-teal-400 underline-offset-2 hover:underline"
                    >
                      {t("Probar app real", "Try live app")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Banner iOS claro si visita desde Safari iPhone */}
        <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
          <IosInstallBanner variant="light" />
        </div>

        {/* SECCIÓN ECOSISTEMA MULTI-ESPACIO */}
        <section
          id="ecosistema"
          className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20"
        >
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-teal-800 uppercase">
                <Layers className="h-3.5 w-3.5" />
                {t("Un solo did:t3n · Múltiples Espacios", "One did:t3n · Multiple Spaces")}
              </span>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#0B1220] sm:text-4xl">
                {t(
                  "Un ecosistema global para cada círculo de confianza.",
                  "A global ecosystem for every circle of trust."
                )}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {t(
                  "El mismo motor soberano que protege a una persona bajo coacción permite organizar familias, comunidades vecinales, clubes deportivos, DAOs y empresas con credenciales verificables y sellos en Terminal 3.",
                  "The same sovereign engine protecting individuals under coercion also powers families, neighborhoods, sports clubs, DAOs, and enterprises with verifiable credentials and Terminal 3 seals."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleEnterApp}
              className="inline-flex items-center gap-2 self-start rounded-full bg-[#0B1220] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              {t("Crear un Espacio ahora", "Create a Space now")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {ecosystemSpaces.map((sp) => {
              const Icon = sp.icon;
              return (
                <article
                  key={sp.title}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-teal-700/40"
                >
                  <div className="space-y-3">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${sp.accent}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{sp.badge}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#0B1220]">
                      {sp.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {sp.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* SECCIÓN 2: COMPARATIVA REAL — POR QUÉ CIFRATE */}
        <section
          id="por-que"
          className="border-y border-slate-200 bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-3">
              <span className="text-xs font-bold tracking-widest text-teal-800 uppercase">
                {t(
                  "Diseño contra amenazas reales",
                  "Engineered for real-world threats"
                )}
              </span>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#0B1220] sm:text-4xl">
                {t(
                  "Por qué las apps de pánico tradicionales fallan cuando más se necesitan.",
                  "Why traditional panic apps fail when you need them most."
                )}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {t(
                  "Cuando el riesgo está cerca, una aplicación visible o un archivo guardado en la galería puede agravar el peligro. Cifrate cambia el modelo completo.",
                  "When danger is close, a visible safety icon or media saved to your camera roll can escalate risk. Cifrate redesigns the entire threat model."
                )}
              </p>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-[#F7F7F4]">
              <div className="grid grid-cols-1 border-b border-slate-200 bg-slate-100/80 px-6 py-3.5 text-xs font-bold tracking-wider text-slate-500 uppercase md:grid-cols-12">
                <div className="md:col-span-4">
                  {t("Escenario", "Scenario")}
                </div>
                <div className="hidden md:col-span-4 md:block">
                  {t("Apps convencionales", "Conventional apps")}
                </div>
                <div className="hidden text-teal-800 md:col-span-4 md:block">
                  {t("Con Cifrate", "With Cifrate")}
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                {comparisonRows.map((row) => (
                  <div
                    key={row.aspect}
                    className="grid grid-cols-1 gap-4 px-6 py-5 md:grid-cols-12 md:items-center"
                  >
                    <div className="text-sm font-bold text-[#0B1220] md:col-span-4">
                      {row.aspect}
                    </div>
                    <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 md:col-span-4">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      <span>{row.traditional}</span>
                    </div>
                    <div className="flex items-start gap-2 text-xs font-medium leading-relaxed text-[#0B1220] md:col-span-4">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <span>{row.cifrate}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 3: BLOQUE DE CONTRASTE OSCURO — TERMINAL 3 TEE EN VIVO */}
        <section
          id="enclave"
          className="bg-[#0B1220] py-16 text-slate-100 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="space-y-5 lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-bold tracking-wider text-teal-300 uppercase">
                  <Lock className="h-3.5 w-3.5" />{" "}
                  {t(
                    "Cómputo Confidencial Terminal 3",
                    "Terminal 3 Confidential Compute"
                  )}
                </span>
                <h2 className="font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {t(
                    "Cada identidad y cada sello se verifican dentro de hardware aislado.",
                    "Every identity and seal is verified inside isolated hardware enclaves."
                  )}
                </h2>
                <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                  {t(
                    "Nuestro contrato Rust/WASM (cifrate-safety) corre dentro de enclaves TEE en ",
                    "Our Rust/WASM contract (cifrate-safety) runs inside hardware TEE enclaves on "
                  )}
                  <strong>T3N Testnet</strong>.{" "}
                  {t(
                    "La base de datos nunca almacena PINs en texto plano, llaves privadas ni archivos multimedia sin cifrar.",
                    "Our database never stores plaintext PINs, private keys, or unencrypted media files."
                  )}
                </p>

                <div className="space-y-2.5 pt-2 text-xs text-slate-300">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
                    <span className="font-mono font-bold text-teal-400">
                      01
                    </span>
                    <span>
                      <strong>
                        {t("did:t3n reales:", "Real did:t3n identities:")}
                      </strong>{" "}
                      {t(
                        "cada usuaria, guardiana y miembro de Espacio (Familia, Vecinos, Club/DAO) obtiene su DID único y VC en T3N (multiplicador 4x–250x).",
                        "every user, guardian, and Space member (Family, Neighbors, Club/DAO) mints a unique DID and VC on T3N (4x–250x multiplier)."
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
                    <span className="font-mono font-bold text-teal-400">
                      02
                    </span>
                    <span>
                      <strong>
                        {t("Delegación acotada:", "Scoped delegation:")}
                      </strong>{" "}
                      {t(
                        "el agente solo puede invocar trigger-emergency y seal-evidence mediante fanOutGrant, nunca alterar políticas.",
                        "the agent can only invoke trigger-emergency and seal-evidence via fanOutGrant, never alter policies."
                      )}
                    </span>
                  </div>
                </div>

                <Link
                  href="/vault/impact"
                  className="inline-flex items-center gap-2 pt-2 text-xs font-bold text-emerald-300 transition hover:text-emerald-200"
                >
                  {t(
                    "Abrir panel de auditoría y tracción T3 en vivo",
                    "Open live T3 audit & traction dashboard"
                  )}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Tarjeta de telemetría en vivo */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-bold text-white">
                        {t(
                          "Telemetría Verificable en Vivo",
                          "Live Verifiable Telemetry"
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {metrics?.t3Runtime.tenantDid
                          ? `${metrics.t3Runtime.tenantDid.slice(0, 26)}...`
                          : "T3N Testnet · cifrate-safety@0.1.0"}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold text-emerald-300">
                      {metrics?.t3Runtime.ready ? "ENCLAVE READY" : "LIVE"}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3.5">
                    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("DIDs Únicos (T3N)", "Unique DIDs (T3N)")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics ? metrics.uniqueDidsTotal : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Espacios Soberanos", "Sovereign Spaces")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics?.spacesCount !== undefined
                          ? metrics.spacesCount
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Invocaciones Agente", "Agent Invocations")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics ? metrics.invocationsCount : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Balance Ledger T3N", "T3N Ledger Balance")}
                      </div>
                      <div className="mt-1 truncate font-mono text-2xl font-bold text-emerald-300">
                        {metrics?.t3LiveLedger
                          ? Number(metrics.t3LiveLedger.availableTokens).toFixed(
                              1
                            )
                          : "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 4: TRES ESCENARIOS COTIDIANOS */}
        <section
          id="escenarios"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl space-y-2">
              <span className="text-xs font-bold tracking-widest text-teal-800 uppercase">
                {t("Uso cotidiano", "Everyday use")}
              </span>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#0B1220] sm:text-4xl">
                {t(
                  "Pensada para acompañarte antes, durante y después.",
                  "Built to protect you before, during, and after."
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleEnterApp}
              className="inline-flex items-center gap-2 self-start rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#0B1220] transition hover:border-slate-400"
            >
              {t("Probar en modo SIMULATION", "Try in SIMULATION mode")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {scenarios.map((sc) => (
              <article
                key={sc.num}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-7 shadow-2xs transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-teal-800">
                      {sc.num}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-semibold text-slate-600">
                      {sc.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 font-serif text-xl font-semibold text-[#0B1220]">
                    {sc.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {sc.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECCIÓN 5: MULTIPLATAFORMA + LÍNEAS DE AYUDA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Tarjeta acceso Web / iPhone / Android */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-7 lg:col-span-7">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-teal-800 uppercase">
                  <Smartphone className="h-4 w-4" />{" "}
                  {t(
                    "Disponible en cualquier teléfono",
                    "Available on any phone"
                  )}
                </div>
                <h3 className="font-serif text-2xl font-semibold text-[#0B1220] sm:text-3xl">
                  {t(
                    "Úsala directo en Web, iPhone (Safari) o Android APK.",
                    "Run directly on Web, iPhone (Safari PWA), or Android APK."
                  )}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {t(
                    "En iPhone se instala desde Safari (Compartir → Agregar a inicio) sin dejar registro en la App Store. En Ajustes decides si abrir directo en Cifrate o activar un camuflaje discreto.",
                    "On iPhone, install from Safari (Share → Add to Home Screen) without leaving an App Store download history. In Settings you choose whether to launch directly or enable a discreet disguise."
                  )}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleEnterApp}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0B1220] px-6 py-3 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  {t("Crear mi identidad ahora", "Create my identity now")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/vault/impact"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-xs font-semibold text-[#0B1220] hover:bg-slate-50"
                >
                  {t("Panel DoraHacks T3", "DoraHacks T3 Panel")}
                </Link>
              </div>
            </div>

            {/* Tarjeta Líneas de Emergencia */}
            <div className="rounded-3xl border border-slate-200 bg-white p-7 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-rose-700 uppercase">
                  <Phone className="h-4 w-4" />{" "}
                  {region === "CL"
                    ? t(
                        "Red de Ayuda Oficial · Chile",
                        "Official Helplines · Chile"
                      )
                    : t(
                        "Líneas de Emergencia · Global",
                        "Emergency Lines · Global"
                      )}
                </div>
                <button
                  type="button"
                  onClick={() => setRegion(region === "CL" ? "GLOBAL" : "CL")}
                  className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 hover:border-teal-700 hover:text-[#0B1220]"
                >
                  {region === "CL" ? "CL ⇄ Global" : "Global ⇄ CL"}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {t(
                  "Llamada directa en un toque incluso sin iniciar sesión.",
                  "One-tap direct call even without signing in."
                )}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {helplines.map((line) => (
                  <a
                    key={line.code}
                    href={line.telHref}
                    className="group rounded-2xl border border-slate-200 bg-[#F7F7F4] p-3 transition hover:border-teal-700 hover:bg-white"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-lg font-bold text-[#0B1220]">
                        {line.code}
                      </span>
                      <Phone className="h-3.5 w-3.5 text-teal-700 transition group-hover:scale-110" />
                    </div>
                    <div className="mt-1 text-xs font-bold text-slate-800">
                      {line.name}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-500">
                      {line.description}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer editorial */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/cifrate-social-light.png"
              alt="Cifrate"
              className="h-7 w-7 rounded-lg border border-slate-200 object-cover"
            />
            <span className="text-xs font-semibold text-slate-600">
              {t(
                "Cifrate · Ecosistema Soberano en Terminal 3 TEE · Santiago, Chile",
                "Cifrate · Sovereign Ecosystem on Terminal 3 TEE · Built in Chile"
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-500">
            <Link href="/verify" className="hover:text-[#0B1220]">
              {t("Verificar", "Verify")}
            </Link>
            <Link href="/privacy" className="hover:text-[#0B1220]">
              {t("Privacidad", "Privacy")}
            </Link>
            <Link href="/terms" className="hover:text-[#0B1220]">
              {t("Términos", "Terms")}
            </Link>
            <Link href="/vault/impact" className="hover:text-[#0B1220]">
              {t("Métricas T3", "T3 Metrics")}
            </Link>
            <button
              type="button"
              onClick={handleEnterApp}
              className="hover:text-[#0B1220]"
            >
              {t("Entrar a la App", "Open App")}
            </button>
          </div>
        </div>
      </footer>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
