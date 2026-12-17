"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  CloudSun,
  Download,
  EyeOff,
  Lock,
  Phone,
  PlayCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone
} from "lucide-react";
import {
  CHILE_HELPLINES,
  GLOBAL_HELPLINES,
  type SpaceType,
  type T3MetricsResponse
} from "@cifrate/shared";
import { HoldToTriggerButton } from "@/components/HoldToTriggerButton";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { getSessionToken } from "@/lib/session";
import { IosInstallBanner } from "./IosInstallBanner";
import { LanguageToggle } from "./LanguageToggle";
import { PinPadModal } from "./PinPadModal";

export function LandingPage() {
  const router = useRouter();
  const { t, region, setRegion } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);
  const [metrics, setMetrics] = useState<T3MetricsResponse | null>(null);
  const [heroSeconds, setHeroSeconds] = useState(14 * 60 + 52);
  const [duressDemo, setDuressDemo] = useState<"idle" | "decoy">("idle");
  const [activeSpace, setActiveSpace] = useState<SpaceType>("PROTECTION");
  const [testAlertSent, setTestAlertSent] = useState<string | null>(null);

  const helplines = region === "CL" ? CHILE_HELPLINES : GLOBAL_HELPLINES;

  useEffect(() => {
    void apiClient
      .getT3Metrics()
      .then((res) => setMetrics(res))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setHeroSeconds((prev) => (prev > 0 ? prev - 1 : 14 * 60 + 52));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  function handleEnterApp() {
    if (getSessionToken()) {
      router.push("/vault");
      return;
    }
    setModalOpen(true);
  }

  const mm = String(Math.floor(heroSeconds / 60)).padStart(2, "0");
  const ss = String(heroSeconds % 60).padStart(2, "0");

  const spaceStories: Array<{
    type: SpaceType;
    num: string;
    name: string;
    capacity: string;
    summary: string;
    primaryAlert: string;
    secondaryAlert: string;
    requireHold: boolean;
    demoFeedback: string;
  }> = [
    {
      type: "PROTECTION",
      num: "01",
      name: t("Protección Personal", "Personal Protection"),
      capacity: t("Hasta 5 guardianas · Enlace 1 uso", "Up to 5 guardians · 1-use link"),
      summary: t(
        "Tu red más íntima. Alertas silenciosas por WhatsApp + Push, PIN de Coacción y camuflaje opcional.",
        "Your closest circle. Silent WhatsApp + Push alerts, Duress PIN, and optional app disguise."
      ),
      primaryAlert: t("SOS Silencioso", "Silent SOS"),
      secondaryAlert: t("Llámame con una excusa", "Call me with an excuse"),
      requireHold: true,
      demoFeedback: t(
        "Simulación: alerta silenciosa sellada en TEE para 3 guardianas verificadas.",
        "Simulation: silent TEE-sealed alert dispatched to 3 verified guardians."
      )
    },
    {
      type: "FAMILY",
      num: "02",
      name: t("Familia y Amigos", "Family & Friends"),
      capacity: t("Hasta 15 miembros · Check-ins", "Up to 15 members · Check-ins"),
      summary: t(
        "Tranquilidad diaria sin botones alarmistas: avisa «Llegué bien» en un toque o comparte tu trayecto a casa.",
        "Everyday reassurance without panic buttons: one-tap «Arrived safely» check-ins and shared trips home."
      ),
      primaryAlert: t("Llegué bien", "Arrived safely"),
      secondaryAlert: t("Necesito ayuda / Recógeme", "Need help / Pick me up"),
      requireHold: false,
      demoFeedback: t(
        "Simulación: aviso «Llegué bien» enviado a tu espacio familiar.",
        "Simulation: «Arrived safely» sent to your family space."
      )
    },
    {
      type: "NEIGHBORS",
      num: "03",
      name: t("Vecinos y Comunidades", "Neighbors & Communities"),
      capacity: t("QR grupal · Hasta 100 vecinos", "Group QR · Up to 100"),
      summary: t(
        "Ingreso con QR grupal sin exponer teléfonos personales. Alertas barriales verificadas anti-spam.",
        "Group QR onboarding without exposing personal phone numbers. Verified anti-spam neighborhood alerts."
      ),
      primaryAlert: t("Alerta Barrial", "Neighborhood Alert"),
      secondaryAlert: t("Emergencia Médica / Incendio", "Medical / Fire Emergency"),
      requireHold: true,
      demoFeedback: t(
        "Simulación: alerta barrial verificada enviada a los vecinos de tu cuadra.",
        "Simulation: verified neighborhood alert broadcast to your block."
      )
    },
    {
      type: "CLUB_DAO",
      num: "04",
      name: t("Clubes y Comunidades", "Clubs & DAOs"),
      capacity: t("QR grupal · Hasta 250 socios", "Group QR · Up to 250"),
      summary: t(
        "Credenciales digitales de socio, actas inmutables, votaciones verificables y avisos urgentes en sede.",
        "Digital member badges, immutable minutes, verifiable polls, and urgent venue incident notices."
      ),
      primaryAlert: t("Incidente en Sede", "Venue Incident"),
      secondaryAlert: t("Convocatoria / Quórum", "Urgent Quorum Call"),
      requireHold: true,
      demoFeedback: t(
        "Simulación: aviso de incidente enviado a la directiva del club.",
        "Simulation: venue incident notice dispatched to club leadership."
      )
    },
    {
      type: "ENTERPRISE",
      num: "05",
      name: t("Empresas · Ley Karin", "Enterprise · Compliance"),
      capacity: t("Hasta 500 · DID propio", "Up to 500 · Own DID"),
      summary: t(
        "Canal de denuncias confidenciales anónimas (Zero-Knowledge), gestión de casos en TEE y seguridad en terreno.",
        "Zero-Knowledge anonymous whistleblowing channel, TEE case management tray, and lone-worker field safety."
      ),
      primaryAlert: t("Seguridad en Terreno", "Field Safety SOS"),
      secondaryAlert: t("Aviso Confidencial", "Confidential Notice"),
      requireHold: true,
      demoFeedback: t(
        "Simulación: alerta de seguridad en terreno enviada solo a supervisores.",
        "Simulation: field safety alert sent exclusively to supervisors."
      )
    }
  ];

  const selectedSpace =
    spaceStories.find((s) => s.type === activeSpace) ?? spaceStories[0];

  return (
    <div className="min-h-screen bg-[#080808] text-[#EDE9DF] selection:bg-[#D99B52] selection:text-[#080808]">
      {/* HERO CINEMATOGRÁFICO 100VH FULL-BLEED */}
      <section className="relative flex min-h-[94vh] flex-col justify-between overflow-hidden">
        {/* Fotografía editorial 35mm de fondo */}
        <img
          src="/editorial/hero-night-street.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Viñetas cinematográficas para contraste perfecto sin matar la luz ámbar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/45 to-[#080808]/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080808]/90 via-[#080808]/35 to-transparent"
        />

        {/* Barra superior minimalista */}
        <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="font-serif text-2xl font-semibold tracking-tight text-[#EDE9DF]">
              Cifrate
            </span>
            <span className="hidden h-3.5 w-px bg-white/25 sm:inline-block" />
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.22em] text-[#D99B52] sm:inline-block">
              {t("Santiago · Global", "Santiago · Global")}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-xs font-medium tracking-wide text-[#EDE9DF]/75 lg:flex">
            <a href="#capitulos" className="transition hover:text-white">
              {t("Historia", "Story")}
            </a>
            <a href="#espacios" className="transition hover:text-white">
              {t("Espacios", "Spaces")}
            </a>
            <a href="#enclave" className="transition hover:text-white">
              {t("Verificabilidad", "Verifiability")}
            </a>
            <Link href="/verify" className="transition hover:text-white">
              {t("Verificar sello", "Verify seal")}
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <LanguageToggle variant="dark" />
            <button
              type="button"
              onClick={handleEnterApp}
              className="rounded-full bg-[#EDE9DF] px-5 py-2 text-xs font-bold text-[#080808] transition hover:bg-white active:scale-95"
            >
              {t("Entrar", "Sign in")}
            </button>
          </div>
        </header>

        {/* Contenido principal abajo (composición de afiche cinematográfico) */}
        <div className="relative z-20 mx-auto w-full max-w-6xl px-5 pb-12 pt-20 sm:px-8 sm:pb-16">
          <div className="grid items-end gap-10 lg:grid-cols-12">
            {/* Izquierda: Titular monumental + CTA */}
            <div className="space-y-6 lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#D99B52]">
                {t(
                  "Protección silenciosa · Evidencia irrefutable",
                  "Silent protection · Irrefutable custody"
                )}
              </p>

              <h1 className="font-serif text-5xl font-medium leading-[0.98] tracking-[-0.03em] text-[#EDE9DF] sm:text-6xl lg:text-[4.85rem]">
                {t("Vuelve a casa ", "Come home ")}
                <span className="italic text-[#E5C18A]">
                  {t("sin dejar rastro.", "without a trace.")}
                </span>
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#EDE9DF]/80 sm:text-lg">
                {t(
                  "Acompañamiento real de trayectos, alertas pensadas para cada espacio de tu vida, PIN silencioso bajo coacción y pruebas cifradas en RAM que nadie puede borrar.",
                  "Real-time journey check-ins, alerts tailored to every space in your life, a silent Duress PIN under coercion, and in-RAM encrypted proof no one can erase."
                )}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handleEnterApp}
                  className="group inline-flex items-center gap-2.5 rounded-full bg-[#EDE9DF] px-7 py-4 text-sm font-bold text-[#080808] shadow-[0_20px_50px_-15px_rgba(217,155,82,0.45)] transition hover:bg-white active:scale-[0.98]"
                >
                  {t("Crear mi espacio gratis", "Create my free space")}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </button>

                <Link
                  href="/vault/drill"
                  className="inline-flex items-center gap-2 rounded-full border border-[#EDE9DF]/25 bg-[#080808]/40 px-5 py-4 text-sm font-medium text-[#EDE9DF] backdrop-blur-md transition hover:border-[#EDE9DF]/50 hover:bg-[#080808]/65"
                >
                  <PlayCircle className="h-4 w-4 text-[#D99B52]" />
                  {t("Probar simulacro (2 min)", "Try 2-min drill")}
                </Link>
              </div>
            </div>

            {/* Derecha: Barra viva flotante de Acompáñame (vidrio ahumado) */}
            <div className="lg:col-span-5 lg:flex lg:justify-end">
              <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#080808]/70 p-4 backdrop-blur-xl shadow-2xl">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#EDE9DF]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#D99B52]" />
                    {t("Acompáñame en vivo", "Safe Journey live")}
                  </span>
                  <span className="font-mono text-[10px] text-[#EDE9DF]/60">
                    {t("Espacio: Familia", "Space: Family")}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-3xl font-semibold tracking-tight text-white">
                      {mm}:{ss}
                    </div>
                    <div className="text-[11px] text-[#EDE9DF]/60">
                      {t(
                        "Escala solo si no confirmas llegada",
                        "Auto-alerts if you don't check in"
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHeroSeconds((s) => s + 15 * 60)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D99B52] px-3.5 py-2 text-xs font-bold text-[#080808] transition hover:bg-[#e5ae6b] active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    15 min
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FRANJA DISCRETA DE EMERGENCIA 1 TOQUE */}
      <div className="border-y border-white/10 bg-[#0D0D0D]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 text-[11px] sm:px-8">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A8A297]">
            {region === "CL"
              ? t("Ayuda oficial 1 toque · Chile", "1-tap official help · Chile")
              : t("Emergencias 1 toque · Global", "1-tap emergency · Global")}
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {helplines.map((line) => (
              <a
                key={line.code}
                href={line.telHref}
                className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#EDE9DF] transition hover:text-[#D99B52]"
              >
                <Phone className="h-3 w-3 text-[#D99B52]" />
                {line.code}
                <span className="hidden font-sans font-normal text-[#A8A297] md:inline">
                  {line.name.split(" ")[0]}
                </span>
              </a>
            ))}
            <button
              type="button"
              onClick={() => setRegion(region === "CL" ? "GLOBAL" : "CL")}
              className="rounded-full border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#A8A297] transition hover:border-[#D99B52] hover:text-white"
            >
              {region === "CL" ? "CL ⇄ Global" : "Global ⇄ CL"}
            </button>
          </div>
        </div>
      </div>

      <main>
        {/* CAPÍTULOS NARRATIVOS FOTOGRÁFICOS */}
        <section
          id="capitulos"
          className="mx-auto max-w-6xl space-y-24 px-5 py-24 sm:px-8 sm:space-y-32 sm:py-32"
        >
          {/* CAPÍTULO I · ANTES DE SALIR */}
          <article className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="overflow-hidden rounded-[2rem] border border-white/10 lg:col-span-7">
              <img
                src="/editorial/chapter-journey.jpg"
                alt={t("Trayecto nocturno acompañado", "Monitored night commute")}
                className="aspect-[16/10] w-full object-cover transition duration-700 hover:scale-[1.02]"
              />
            </div>
            <div className="space-y-5 lg:col-span-5">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#D99B52]">
                {t("Capítulo I · Antes de salir", "Chapter I · Before you leave")}
              </span>
              <h2 className="font-serif text-3xl font-medium leading-[1.08] text-[#EDE9DF] sm:text-4xl">
                {t(
                  "Si el reloj vence y no llegaste, el servidor actúa por ti.",
                  "If the clock runs out and you haven't arrived, the server acts for you."
                )}
              </h2>
              <p className="text-sm leading-relaxed text-[#A8A297] sm:text-base">
                {t(
                  "Antes de subir a un auto o caminar de noche, elige qué espacio te acompaña (tu familia, tu círculo de protección o tu equipo en terreno) y fija 15, 30 o 60 minutos. Incluso si te quedas sin señal o sin batería, el vigilante remoto escala la alerta automáticamente.",
                  "Before stepping into a ride or walking at night, choose which space accompanies you (family, protection circle, or field team) and set 15, 30, or 60 minutes. Even if you lose signal or battery, the server watchdog escalates automatically."
                )}
              </p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 font-mono text-[11px] text-[#EDE9DF]/80">
                <span>15 / 30 / 60 min</span>
                <span>+15 min 1-toque</span>
                <span>Watchdog 15s</span>
              </div>
            </div>
          </article>

          {/* CAPÍTULO II · SI TE OBLIGAN */}
          <article className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="order-2 space-y-5 lg:order-1 lg:col-span-5">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#D99B52]">
                {t("Capítulo II · Si te obligan", "Chapter II · Under coercion")}
              </span>
              <h2 className="font-serif text-3xl font-medium leading-[1.08] text-[#EDE9DF] sm:text-4xl">
                {t(
                  "Dos PINs. Una misma pantalla. Cero sospechas.",
                  "Two PINs. One screen. Zero suspicion."
                )}
              </h2>
              <p className="text-sm leading-relaxed text-[#A8A297] sm:text-base">
                {t(
                  "Las apps tradicionales fallan cuando alguien mira tu teléfono. En Cifrate tienes un PIN normal y un PIN de Coacción: si te obligan a abrirla o cancelar un trayecto, muestra una pantalla inofensiva (como el clima de Santiago) mientras alerta en silencio.",
                  "Traditional panic apps fail when someone watches your screen. Cifrate gives you a Normal PIN and a Duress PIN: if forced to unlock or cancel, it displays a harmless screen (like local weather) while alerting silently."
                )}
              </p>

              {/* Micro-demo inline de PIN de Coacción */}
              <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
                {duressDemo === "idle" ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-[#EDE9DF]/85">
                      {t(
                        "Mira qué ve quien te revisa el teléfono:",
                        "See what someone inspecting your phone sees:"
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDuressDemo("decoy")}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D99B52] px-4 py-2 text-xs font-bold text-[#080808] transition hover:bg-[#e5ae6b]"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      {t("Simular Coacción", "Simulate Duress")}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-sky-700 to-blue-800 px-4 py-3 text-white">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-sky-100">
                          Clima Santiago
                        </div>
                        <div className="text-xl font-light">22° · Despejado</div>
                      </div>
                      <CloudSun className="h-8 w-8 text-amber-200" />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#E5C18A]">
                      <span>
                        {t(
                          "En segundo plano: alerta REAL enviada a 3 guardianas + sello TEE.",
                          "In background: REAL alert sent to 3 guardians + TEE seal."
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDuressDemo("idle")}
                        className="shrink-0 rounded-lg border border-white/15 p-1.5 text-[#EDE9DF] hover:bg-white/10"
                        aria-label="Reiniciar"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="order-1 overflow-hidden rounded-[2rem] border border-white/10 lg:order-2 lg:col-span-7">
              <img
                src="/editorial/chapter-disguise.jpg"
                alt={t("Discreción y privacidad", "Discretion and privacy")}
                className="aspect-[16/10] w-full object-cover transition duration-700 hover:scale-[1.02]"
              />
            </div>
          </article>

          {/* CAPÍTULO III · ESPACIOS Y ALERTAS A MEDIDA */}
          <article id="espacios" className="space-y-12">
            <div className="relative overflow-hidden rounded-[2.25rem] border border-white/10">
              <img
                src="/editorial/chapter-community.jpg"
                alt={t("Comunidad y hogar al atardecer", "Neighborhood at twilight")}
                className="h-[280px] w-full object-cover sm:h-[380px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/40 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#D99B52]">
                  {t(
                    "Capítulo III · Un espacio para cada círculo",
                    "Chapter III · A space for every circle"
                  )}
                </span>
                <h2 className="mt-2 max-w-2xl font-serif text-3xl font-medium leading-[1.06] text-[#EDE9DF] sm:text-5xl">
                  {t(
                    "Cinco tipos de espacios. Alertas diseñadas para cada uno.",
                    "Five types of spaces. Alerts crafted for each."
                  )}
                </h2>
              </div>
            </div>

            {/* Selector editorial + prueba interactiva de alerta Hold-to-Trigger */}
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="divide-y divide-white/10 border-y border-white/10 lg:col-span-5">
                {spaceStories.map((item) => {
                  const isActive = item.type === activeSpace;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => {
                        setActiveSpace(item.type);
                        setTestAlertSent(null);
                      }}
                      className={`flex w-full items-center justify-between gap-4 py-4 text-left transition ${
                        isActive
                          ? "text-[#EDE9DF]"
                          : "text-[#A8A297]/70 hover:text-[#EDE9DF]"
                      }`}
                    >
                      <div className="flex items-baseline gap-4">
                        <span
                          className={`font-mono text-xs ${
                            isActive ? "text-[#D99B52]" : "text-white/30"
                          }`}
                        >
                          {item.num}
                        </span>
                        <div>
                          <span className="block font-serif text-xl font-medium">
                            {item.name}
                          </span>
                          <span className="text-[11px] text-[#A8A297]">
                            {item.capacity}
                          </span>
                        </div>
                      </div>
                      <ArrowRight
                        className={`h-4 w-4 shrink-0 transition ${
                          isActive
                            ? "text-[#D99B52] opacity-100"
                            : "opacity-0"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col justify-between rounded-[2rem] border border-white/10 bg-[#101010] p-7 sm:p-9 lg:col-span-7">
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <span className="font-mono text-xs uppercase tracking-[0.18em] text-[#D99B52]">
                      {selectedSpace.num} · {selectedSpace.name}
                    </span>
                    <span className="text-[11px] text-[#A8A297]">
                      {selectedSpace.capacity}
                    </span>
                  </div>

                  <p className="text-base leading-relaxed text-[#EDE9DF]/90">
                    {selectedSpace.summary}
                  </p>

                  <div className="space-y-2 pt-1 text-xs text-[#A8A297]">
                    <div className="flex items-center gap-2 text-[#EDE9DF]">
                      <Bell className="h-3.5 w-3.5 text-[#D99B52]" />
                      <span className="font-semibold">
                        {t("Alertas que puedes activar al crearlo:", "Alerts you can enable right after creating:")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#EDE9DF]">
                        <Check className="h-3 w-3 text-[#D99B52]" />
                        {selectedSpace.primaryAlert}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#EDE9DF]">
                        <Check className="h-3 w-3 text-[#D99B52]" />
                        {selectedSpace.secondaryAlert}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
                  <HoldToTriggerButton
                    requireHold={selectedSpace.requireHold}
                    holdDurationMs={1400}
                    onTrigger={() =>
                      setTestAlertSent(selectedSpace.demoFeedback)
                    }
                    holdHint={t(
                      "Mantén presionado 1.5s para probar la sensación real",
                      "Hold 1.5s to feel the accidental-tap safeguard"
                    )}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D99B52] py-3.5 text-xs font-bold text-[#080808] transition hover:bg-[#e5ae6b]"
                  >
                    <span>
                      {t("Probar alerta:", "Test alert:")}{" "}
                      {selectedSpace.primaryAlert}
                    </span>
                  </HoldToTriggerButton>

                  {testAlertSent && (
                    <p className="text-center text-xs text-[#E5C18A]">
                      {testAlertSent}
                    </p>
                  )}

                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={handleEnterApp}
                      className="text-xs font-semibold text-[#EDE9DF]/75 underline underline-offset-4 transition hover:text-white"
                    >
                      {t(
                        `Crear mi espacio de ${selectedSpace.name} ahora →`,
                        `Create my ${selectedSpace.name} space now →`
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </section>

        {/* VERIFICABILIDAD & TELEMETRÍA EN VIVO (TERMINAL 3 TEE) */}
        <section
          id="enclave"
          className="border-y border-white/10 bg-[#0D0D0D] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid items-end gap-12 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#D99B52]">
                  {t(
                    "Bóveda E2EE en RAM · Terminal 3 TEE",
                    "In-RAM E2EE Vault · Terminal 3 TEE"
                  )}
                </span>
                <h2 className="font-serif text-3xl font-medium leading-[1.08] text-[#EDE9DF] sm:text-5xl">
                  {t("Evidencia cifrada en origen. ", "Encrypted at the source. ")}
                  <span className="italic text-[#E5C18A]">
                    {t("Verificable ante cualquiera.", "Verifiable by anyone.")}
                  </span>
                </h2>
                <p className="text-sm leading-relaxed text-[#A8A297] sm:text-base">
                  {t(
                    "Audios, fotos (sin tocar tu galería) y bitácoras se cifran en la memoria RAM con AES-256-GCM y reciben un sello Merkle inmutable en enclaves hardware Terminal 3. Cualquier tercero puede validar un certificado PDF/JSON sin iniciar sesión.",
                    "Audio, photos (zero gallery trace), and logs are encrypted in RAM with AES-256-GCM and sealed inside Terminal 3 hardware enclaves. Anyone can verify a PDF/JSON certificate publicly without signing in."
                  )}
                </p>
                <div className="flex flex-wrap gap-4 pt-2 text-xs font-semibold">
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-1.5 text-[#EDE9DF] underline decoration-[#D99B52] underline-offset-4 hover:text-[#E5C18A]"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#D99B52]" />
                    {t("Abrir verificador público (/verify)", "Open public verifier (/verify)")}
                  </Link>
                  <Link
                    href="/vault/impact"
                    className="inline-flex items-center gap-1 text-[#A8A297] transition hover:text-[#EDE9DF]"
                  >
                    {t("Panel de auditoría T3N", "T3N live audit panel")}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 lg:col-span-6">
                <div className="bg-[#0A0A0A] p-6">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#A8A297]">
                    {t("DIDs Únicos (T3N)", "Unique DIDs (T3N)")}
                  </div>
                  <div className="mt-2 font-mono text-3xl font-semibold text-[#EDE9DF]">
                    {metrics ? metrics.uniqueDidsTotal : "—"}
                  </div>
                </div>
                <div className="bg-[#0A0A0A] p-6">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#A8A297]">
                    {t("Espacios Soberanos", "Sovereign Spaces")}
                  </div>
                  <div className="mt-2 font-mono text-3xl font-semibold text-[#EDE9DF]">
                    {metrics?.spacesCount !== undefined ? metrics.spacesCount : "—"}
                  </div>
                </div>
                <div className="bg-[#0A0A0A] p-6">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#A8A297]">
                    {t("Operaciones TEE", "TEE Operations")}
                  </div>
                  <div className="mt-2 font-mono text-3xl font-semibold text-[#EDE9DF]">
                    {metrics ? metrics.invocationsCount : "—"}
                  </div>
                </div>
                <div className="bg-[#0A0A0A] p-6">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#A8A297]">
                    {t("Balance Ledger T3N", "T3N Ledger Balance")}
                  </div>
                  <div className="mt-2 truncate font-mono text-2xl font-semibold text-[#D99B52]">
                    {metrics?.t3LiveLedger
                      ? Number(metrics.t3LiveLedger.availableTokens).toFixed(1)
                      : "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CIERRE EDITORIAL + INSTALACIÓN MÓVIL (PWA / APK v3.2) */}
        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <IosInstallBanner />

          <div className="mt-8 grid items-center gap-10 rounded-[2.25rem] border border-white/10 bg-[#101010] p-8 sm:p-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[#D99B52]">
                <Smartphone className="h-3.5 w-3.5" />
                {t("Web · iPhone PWA · Android APK v3.2", "Web · iPhone PWA · Android APK v3.2")}
              </span>
              <h2 className="font-serif text-3xl font-medium leading-tight text-[#EDE9DF] sm:text-5xl">
                {t(
                  "Empieza hoy. Sin contraseñas y sin rastro.",
                  "Start today. Passwordless and without a trace."
                )}
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#A8A297]">
                {t(
                  "Instálala en iPhone desde Safari (Compartir → Agregar a inicio) sin dejar historial en la App Store, o descarga la APK Android nativa v3.2 con cámara sin galería y vibración háptica.",
                  "Install on iPhone from Safari (Share → Add to Home Screen) leaving zero App Store history, or download the native Android APK v3.2 with gallery-free camera and haptics."
                )}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:flex-col">
              <button
                type="button"
                onClick={handleEnterApp}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#EDE9DF] px-7 py-4 text-sm font-bold text-[#080808] transition hover:bg-white"
              >
                <ShieldCheck className="h-4 w-4" />
                {t("Crear mi identidad ahora", "Create my identity now")}
              </button>
              <a
                href="https://github.com/misterexcel/Cifrate/releases/latest"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-xs font-semibold text-[#EDE9DF] transition hover:border-[#D99B52] hover:text-white"
              >
                <Download className="h-4 w-4 text-[#D99B52]" />
                {t("Descargar Android APK v3.2", "Download Android APK v3.2")}
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER MINIMALISTA */}
      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-serif text-base font-semibold text-[#EDE9DF]">
              Cifrate
            </span>
            <span className="text-xs text-[#A8A297]">
              {t(
                "Seguridad Soberana en Terminal 3 TEE · Santiago, Chile",
                "Sovereign Safety on Terminal 3 TEE · Built in Chile"
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#A8A297]">
            <Link href="/verify" className="hover:text-[#EDE9DF]">
              {t("Verificar", "Verify")}
            </Link>
            <Link href="/privacy" className="hover:text-[#EDE9DF]">
              {t("Privacidad", "Privacy")}
            </Link>
            <Link href="/terms" className="hover:text-[#EDE9DF]">
              {t("Términos", "Terms")}
            </Link>
            <Link href="/vault/impact" className="hover:text-[#EDE9DF]">
              {t("Métricas T3", "T3 Metrics")}
            </Link>
            <button
              type="button"
              onClick={handleEnterApp}
              className="text-[#EDE9DF] underline decoration-[#D99B52] underline-offset-4"
            >
              {t("Abrir App", "Open App")}
            </button>
          </div>
        </div>
      </footer>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
