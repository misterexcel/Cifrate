"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  Download,
  HeartHandshake,
  Home,
  Lock,
  Phone,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trophy,
  X
} from "lucide-react";
import {
  CHILE_HELPLINES,
  GLOBAL_HELPLINES,
  type SpaceType,
  type T3MetricsResponse
} from "@cifrate/shared";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { getSessionToken } from "@/lib/session";
import { IosInstallBanner } from "./IosInstallBanner";
import { LandingSimulator } from "./LandingSimulator";
import { LanguageToggle } from "./LanguageToggle";
import { PinPadModal } from "./PinPadModal";

export function LandingPage() {
  const router = useRouter();
  const { t, region, setRegion } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);
  const [metrics, setMetrics] = useState<T3MetricsResponse | null>(null);
  const [activeSpace, setActiveSpace] = useState<SpaceType>("PROTECTION");
  const helplines = region === "CL" ? CHILE_HELPLINES : GLOBAL_HELPLINES;

  useEffect(() => {
    void apiClient
      .getT3Metrics()
      .then((res) => setMetrics(res))
      .catch(() => {});
  }, []);

  function handleEnterApp() {
    if (getSessionToken()) {
      router.push("/vault");
      return;
    }
    setModalOpen(true);
  }

  const spacesCatalog: Array<{
    type: SpaceType;
    num: string;
    icon: typeof ShieldCheck;
    name: string;
    shortTag: string;
    headline: string;
    story: string;
    onboarding: string;
    alerts: string[];
    accentText: string;
    accentBorder: string;
  }> = [
    {
      type: "PROTECTION",
      num: "01",
      icon: ShieldCheck,
      name: t("Protección Personal", "Personal Protection"),
      shortTag: t("Hasta 5 guardianas · 1 uso", "Up to 5 guardians · 1-use"),
      headline: t(
        "Respaldo invisible cuando no puedes pedir ayuda en voz alta.",
        "Invisible backup when you cannot ask for help out loud."
      ),
      story: t(
        "Camuflaje opcional (Clima o Calculadora), PIN de Coacción que muestra una pantalla inofensiva mientras avisa en silencio, y alertas por WhatsApp + Push solo a tus guardianas verificadas.",
        "Optional disguise (Weather or Calculator), Duress PIN showing a harmless decoy screen while alerting silently, and WhatsApp + Push alerts exclusively to verified guardians."
      ),
      onboarding: t(
        "Invitación cifrada de 1 solo uso vía WhatsApp",
        "Single-use encrypted invite via WhatsApp"
      ),
      alerts: [
        t("SOS Silencioso (mantener 2s)", "Silent SOS (hold 2s)"),
        t("Llámame con una excusa", "Call me with an excuse")
      ],
      accentText: "text-rose-300",
      accentBorder: "border-rose-500/30"
    },
    {
      type: "FAMILY",
      num: "02",
      icon: HeartHandshake,
      name: t("Familia y Amigos", "Family & Friends"),
      shortTag: t("Hasta 15 miembros · Check-ins", "Up to 15 members · Check-ins"),
      headline: t(
        "Tranquilidad cotidiana sin el ruido de un botón de pánico.",
        "Everyday peace of mind without panic-button anxiety."
      ),
      story: t(
        "Ideal para avisar que llegaste bien en 1 toque, pedir que te recojan o compartir un trayecto Acompáñame con tus padres, pareja o amigos cercanos.",
        "Built for one-tap «Arrived safely» check-ins, pickup requests, and monitored Safe Journeys shared with parents, partners, or close friends."
      ),
      onboarding: t(
        "Enlace privado con credencial familiar",
        "Private link with family credential"
      ),
      alerts: [
        t("Llegué bien (1 toque)", "Arrived safely (1 tap)"),
        t("Necesito ayuda / Recógeme", "Need help / Pick me up")
      ],
      accentText: "text-emerald-300",
      accentBorder: "border-emerald-500/30"
    },
    {
      type: "NEIGHBORS",
      num: "03",
      icon: Home,
      name: t("Vecinos y Comunidades", "Neighbors & Communities"),
      shortTag: t("QR grupal · Hasta 100 vecinos", "Group QR · Up to 100"),
      headline: t(
        "Alertas barriales reales, sin spam ni números expuestos.",
        "Real neighborhood alerts, without spam or exposed phone numbers."
      ),
      story: t(
        "Imprime o comparte un QR grupal para tu edificio o pasaje. Cada vecino recibe su credencial verificada y puede activar alertas de seguridad, médicas o de servicios selladas en TEE.",
        "Share a reusable group QR for your building or street. Every neighbor gets a verified credential and can trigger TEE-sealed security, medical, or utility alerts."
      ),
      onboarding: t(
        "QR grupal reutilizable (100% offline)",
        "Reusable group QR (generated locally)"
      ),
      alerts: [
        t("Alerta de Seguridad Barrial", "Neighborhood Security Alert"),
        t("Emergencia Médica / Incendio", "Medical / Fire Emergency")
      ],
      accentText: "text-amber-300",
      accentBorder: "border-amber-500/30"
    },
    {
      type: "CLUB_DAO",
      num: "04",
      icon: Trophy,
      name: t("Clubes Deportivos y DAOs", "Sports Clubs & DAOs"),
      shortTag: t("QR grupal · Hasta 250 socios", "Group QR · Up to 250"),
      headline: t(
        "Gobernanza verificable, actas inmutables y avisos urgentes.",
        "Verifiable governance, immutable minutes, and urgent notices."
      ),
      story: t(
        "Emite carnets digitales verificables en segundos, sella actas de asamblea, realiza votaciones internas transparentes y coordina incidentes en eventos o sedes.",
        "Issue verifiable digital membership badges in seconds, seal meeting minutes, run transparent internal polls, and coordinate venue incidents."
      ),
      onboarding: t(
        "QR de ingreso con credencial de socio",
        "Onboarding QR with member credential"
      ),
      alerts: [
        t("Incidente en Evento / Sede", "Event / Venue Incident"),
        t("Convocatoria Urgente / Quórum", "Urgent Call / Quorum")
      ],
      accentText: "text-sky-300",
      accentBorder: "border-sky-500/30"
    },
    {
      type: "ENTERPRISE",
      num: "05",
      icon: Building2,
      name: t("Empresas & Cumplimiento", "Enterprise & Compliance"),
      shortTag: t("Hasta 500 · Ley Karin", "Up to 500 · Compliance"),
      headline: t(
        "Canal de denuncias Zero-Knowledge y seguridad en terreno.",
        "Zero-Knowledge whistleblowing and lone-worker field safety."
      ),
      story: t(
        "Cada empresa obtiene su propio DID emisor. Permite denuncias confidenciales anónimas verificables (ref. Ley Karin), bandeja de casos sellada en TEE y respaldo para equipos en terreno.",
        "Every organization gets its own issuer DID. Enables verifiable anonymous whistleblowing, a TEE-sealed case management tray, and lone-worker field check-ins."
      ),
      onboarding: t(
        "DID organizacional + QR corporativo",
        "Organizational DID + corporate QR"
      ),
      alerts: [
        t("Alerta de Seguridad en Terreno", "Field Safety SOS"),
        t("Aviso Confidencial a Cumplimiento", "Confidential Compliance Notice")
      ],
      accentText: "text-indigo-300",
      accentBorder: "border-indigo-500/30"
    }
  ];

  const currentSpace =
    spacesCatalog.find((s) => s.type === activeSpace) ?? spacesCatalog[0];
  const CurrentSpaceIcon = currentSpace.icon;

  const manifestoRows = [
    {
      moment: t("Si revisan tu teléfono", "If someone checks your phone"),
      others: t(
        "Ícono obvio de pánico o botón rojo expuesto en el inicio.",
        "Obvious panic icon or red emergency button exposed on screen."
      ),
      cifrate: t(
        "Camuflaje opcional (Clima o Calculadora) e instalación en iPhone sin dejar historial en App Store.",
        "Optional disguise (Weather or Calculator) and iPhone PWA install with zero App Store history."
      )
    },
    {
      moment: t("Si te obligan a desbloquear", "If forced to unlock or cancel"),
      others: t(
        "Cancelar detiene todo; cero defensa bajo coacción física.",
        "Canceling stops everything; zero protection under coercion."
      ),
      cifrate: t(
        "PIN de Coacción (DURESS): simula normalidad total mientras alerta en silencio en el enclave TEE.",
        "Duress PIN: displays an innocent screen while silently escalating inside the TEE enclave."
      )
    },
    {
      moment: t("Cuando necesitas pruebas", "When you need evidence"),
      others: t(
        "Fotos y audios en la galería pública o en servidores sin cifrar.",
        "Photos and audio saved in the phone gallery or unencrypted servers."
      ),
      cifrate: t(
        "Captura directa en RAM cifrada con AES-256-GCM (sin galería) y descifrado pericial local.",
        "In-RAM AES-256-GCM capture (zero gallery trace) with local forensic decryption."
      )
    },
    {
      moment: t("Ante denuncia o auditoría", "In legal or audit review"),
      others: t(
        "Capturas de pantalla fáciles de impugnar sin cadena de custodia.",
        "Loose screenshots easily challenged without chain of custody."
      ),
      cifrate: t(
        "Certificado PDF/JSON con sello Merkle inmutable y verificador público Zero-Knowledge en /verify.",
        "Printable PDF/JSON certificate with immutable Merkle seal and public verifier at /verify."
      )
    }
  ];

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0B111C] selection:bg-teal-700 selection:text-white">
      {/* Franja superior discreta — Líneas de emergencia 1 toque */}
      <div className="border-b border-white/10 bg-[#04070C] text-slate-300">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="font-mono text-[10px] tracking-wide text-slate-400">
              {metrics?.t3Runtime.ready
                ? t(
                    `ENCLAVE T3N ACTIVO · ${metrics.t3Runtime.env.toUpperCase()}`,
                    `T3N ENCLAVE LIVE · ${metrics.t3Runtime.env.toUpperCase()}`
                  )
                : "TERMINAL 3 TEE · ZERO-PLAINTEXT"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-[10px] text-slate-500">
              {region === "CL"
                ? t("Emergencias Chile:", "Chile Emergency:")
                : t("Emergencias Global:", "Global Emergency:")}
            </span>
            {helplines.map((line) => (
              <a
                key={line.code}
                href={line.telHref}
                className="inline-flex items-center gap-1 font-mono font-semibold text-white transition hover:text-teal-300"
              >
                <Phone className="h-3 w-3 text-teal-400" />
                {line.code}
              </a>
            ))}
            <button
              type="button"
              onClick={() => setRegion(region === "CL" ? "GLOBAL" : "CL")}
              className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 transition hover:border-teal-400 hover:text-white"
            >
              {region === "CL" ? "CL ⇄ Global" : "Global ⇄ CL"}
            </button>
          </div>
        </div>
      </div>

      {/* HERO CINEMATOGRÁFICO OBSIDIAN */}
      <section className="relative overflow-hidden bg-[#060A10] text-[#F5F3EE]">
        <div
          aria-hidden="true"
          className="cifrate-grain pointer-events-none absolute inset-0 opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 top-10 h-[480px] w-[480px] rounded-full bg-teal-600/15 blur-[130px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 bottom-0 h-[420px] w-[420px] rounded-full bg-amber-500/10 blur-[130px]"
        />

        {/* Navbar integrado sobre el lienzo oscuro */}
        <header className="relative z-30 border-b border-white/[0.07]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/brand/cifrate-social-dark.png"
                alt="Cifrate"
                className="h-9 w-9 rounded-xl border border-white/15 object-cover"
              />
              <div className="leading-none">
                <span className="block font-serif text-lg font-semibold tracking-tight text-white">
                  Cifrate
                </span>
                <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-teal-300/90">
                  {t("Seguridad Soberana", "Sovereign Safety")}
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-7 text-xs font-medium text-slate-300 lg:flex">
              <a href="#espacios" className="transition hover:text-white">
                {t("Espacios", "Spaces")}
              </a>
              <a href="#manifiesto" className="transition hover:text-white">
                {t("Por qué Cifrate", "Why Cifrate")}
              </a>
              <a href="#confianza" className="transition hover:text-white">
                {t("Enclave T3N", "T3N Enclave")}
              </a>
              <Link href="/verify" className="transition hover:text-white">
                {t("Verificar sello", "Verify seal")}
              </Link>
              <Link
                href="/vault/impact"
                className="inline-flex items-center gap-1 text-teal-300 transition hover:text-teal-200"
              >
                {t("Tracción en vivo", "Live traction")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <LanguageToggle variant="dark" />
              <button
                type="button"
                onClick={handleEnterApp}
                className="inline-flex items-center gap-2 rounded-full bg-[#F5F3EE] px-4 py-2 text-xs font-bold text-[#060A10] transition hover:bg-white active:scale-95"
              >
                {t("Entrar", "Sign in")}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Contenido Hero asimétrico */}
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pb-24 sm:pt-16">
          <div className="grid items-center gap-14 lg:grid-cols-12">
            {/* Narrativa editorial */}
            <div className="space-y-8 lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-teal-300">
                {t(
                  "Nacida en Chile · Privacidad verificable para el mundo",
                  "Born in Chile · Verifiable privacy for the world"
                )}
              </p>

              <h1 className="font-serif text-4xl font-medium leading-[1.03] tracking-[-0.025em] text-white sm:text-6xl lg:text-[4.25rem]">
                {t("Seguridad que no deja rastro. ", "Safety without a trace. ")}
                <span className="italic text-teal-300">
                  {t(
                    "Pruebas que nadie puede borrar.",
                    "Proof no one can erase."
                  )}
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {t(
                  "Crea espacios privados para tu círculo de protección, familia, vecinos, club o empresa. Configura alertas a medida, activa un PIN silencioso bajo coacción y resguarda evidencia cifrada en RAM sin tocar tu galería.",
                  "Create private spaces for your protection circle, family, neighbors, club, or company. Tailor alerts per space, unlock silently under duress, and seal in-RAM encrypted evidence without touching your gallery."
                )}
              </p>

              {/* CTA dominante único + acción secundaria limpia */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={handleEnterApp}
                  className="group inline-flex items-center gap-2.5 rounded-full bg-[#F5F3EE] px-7 py-4 text-sm font-bold text-[#060A10] shadow-[0_18px_40px_-12px_rgba(94,234,212,0.35)] transition hover:bg-white active:scale-[0.98]"
                >
                  {t("Crear mi espacio gratis", "Create my free space")}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </button>

                <Link
                  href="/vault/drill"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-4 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/[0.08]"
                >
                  <PlayCircle className="h-4 w-4 text-teal-300" />
                  {t("Simulacro seguro (2 min)", "Safe 2-min drill")}
                </Link>
              </div>

              {/* Micro-accesos directos */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
                <a
                  href="https://github.com/misterexcel/Cifrate/releases/latest"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-slate-300 transition hover:text-teal-300"
                >
                  <Download className="h-3.5 w-3.5 text-teal-400" />
                  {t("Descargar Android APK v3.2", "Download Android APK v3.2")}
                </a>
                <span className="text-white/20">/</span>
                <Link
                  href="/verify"
                  className="font-medium text-slate-300 transition hover:text-teal-300"
                >
                  {t("Verificador público (/verify)", "Public verifier (/verify)")}
                </Link>
              </div>

              {/* Cifras editoriales sobrias */}
              <div className="grid grid-cols-3 gap-6 border-t border-white/10 pt-7">
                <div>
                  <div className="font-mono text-2xl font-bold text-white sm:text-3xl">
                    {metrics ? metrics.uniqueDidsTotal : "did:t3n"}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {t("Identidades verificadas", "Verified identities")}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-white sm:text-3xl">
                    5
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {t("Tipos de espacio y alerta", "Space & alert types")}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-teal-300 sm:text-3xl">
                    0%
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {t("Datos en claro o galería", "Plaintext or gallery trace")}
                  </div>
                </div>
              </div>
            </div>

            {/* Simulador interactivo vivo */}
            <div className="lg:col-span-5">
              <div className="mb-3 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-400 lg:justify-end">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-teal-400" />
                {t(
                  "Interactivo · Prueba el PIN de Coacción y las alertas aquí",
                  "Interactive · Test the Duress PIN & alerts right here"
                )}
              </div>
              <LandingSimulator onEnterApp={handleEnterApp} />
            </div>
          </div>
        </div>
      </section>

      <main>
        {/* SECCIÓN 2: ESCAPARATE EDITORIAL DE LOS 5 ESPACIOS */}
        <section
          id="espacios"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28"
        >
          <div className="mb-12 max-w-2xl space-y-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-800">
              {t("01 · Un espacio para cada círculo", "01 · A space for every circle")}
            </span>
            <h2 className="font-serif text-3xl font-medium leading-[1.08] tracking-tight text-[#0B111C] sm:text-5xl">
              {t(
                "Cada comunidad necesita alertas distintas.",
                "Every community needs different alerts."
              )}
            </h2>
            <p className="text-base leading-relaxed text-slate-600">
              {t(
                "Registra tu espacio en segundos y activa solo las alertas que tienen sentido para ese grupo. Sin ruido, sin mezclar tu vida personal con tu trabajo o tu barrio.",
                "Create your space in seconds and enable only the alerts that fit that group. No noise, and never mixing personal safety with work or neighborhood chats."
              )}
            </p>
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Índice editorial izquierdo */}
            <div className="divide-y divide-slate-300/80 border-y border-slate-300/80 lg:col-span-5">
              {spacesCatalog.map((item) => {
                const isSelected = item.type === activeSpace;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setActiveSpace(item.type)}
                    className={`group flex w-full items-center justify-between gap-4 py-5 text-left transition ${
                      isSelected
                        ? "text-[#0B111C]"
                        : "text-slate-500 hover:text-[#0B111C]"
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`font-mono text-xs font-bold ${
                          isSelected ? "text-teal-800" : "text-slate-400"
                        }`}
                      >
                        {item.num}
                      </span>
                      <div>
                        <span className="block font-serif text-xl font-medium tracking-tight">
                          {item.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {item.shortTag}
                        </span>
                      </div>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition ${
                        isSelected
                          ? "translate-x-0 text-teal-800 opacity-100"
                          : "-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-60"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Panel inmersivo del espacio activo */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-[2rem] bg-[#0B111C] p-7 text-[#F5F3EE] shadow-[0_28px_70px_-24px_rgba(11,17,28,0.45)] sm:p-10">
                <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-6">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl border bg-white/[0.04] ${currentSpace.accentBorder} ${currentSpace.accentText}`}
                    >
                      <CurrentSpaceIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-[0.18em] ${currentSpace.accentText}`}
                      >
                        {currentSpace.num} · {currentSpace.name}
                      </span>
                      <p className="text-xs text-slate-400">
                        {currentSpace.shortTag}
                      </p>
                    </div>
                  </div>
                </div>

                <h3 className="mt-7 font-serif text-2xl font-medium leading-snug text-white sm:text-3xl">
                  {currentSpace.headline}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  {currentSpace.story}
                </p>

                {/* Alertas preconfiguradas + Onboarding */}
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-teal-300">
                      <Bell className="h-3.5 w-3.5" />
                      {t("Alertas recomendadas", "Recommended alerts")}
                    </div>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-200">
                      {currentSpace.alerts.map((al) => (
                        <li key={al} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                          <span>{al}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <QrCode className="h-3.5 w-3.5" />
                      {t("Cómo se unen", "How members join")}
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                      {currentSpace.onboarding}
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                  <button
                    type="button"
                    onClick={handleEnterApp}
                    className="inline-flex items-center gap-2 rounded-full bg-[#F5F3EE] px-6 py-3 text-xs font-bold text-[#060A10] transition hover:bg-white"
                  >
                    {t(
                      `Crear espacio de ${currentSpace.name}`,
                      `Create ${currentSpace.name} space`
                    )}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono text-[10px] text-slate-400">
                    {t("Gratis · Sin tarjeta", "Free · No card required")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 3: MANIFIESTO DE CONTRASTE (DISEÑO EDITORIAL DE LÍNEAS) */}
        <section
          id="manifiesto"
          className="border-y border-slate-300/80 bg-[#ECE9E1]/60 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-xl space-y-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-800">
                  {t("02 · Diseño bajo amenaza real", "02 · Built for real threats")}
                </span>
                <h2 className="font-serif text-3xl font-medium leading-[1.08] tracking-tight text-[#0B111C] sm:text-5xl">
                  {t(
                    "Lo que otras apps dejan expuesto.",
                    "What other safety apps leave exposed."
                  )}
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-slate-600">
                {t(
                  "Un botón de pánico rojo en tu pantalla sirve de poco si alguien está mirando tu teléfono. Cifrate fue diseñada para resistir inspección y coacción.",
                  "A bright red panic button fails when someone is watching your screen. Cifrate was engineered to withstand inspection and coercion."
                )}
              </p>
            </div>

            <div className="divide-y divide-slate-300/90 border-t border-slate-300/90">
              {manifestoRows.map((row) => (
                <div
                  key={row.moment}
                  className="grid gap-4 py-7 md:grid-cols-12 md:items-start md:gap-8"
                >
                  <div className="md:col-span-3">
                    <h3 className="font-serif text-lg font-semibold text-[#0B111C]">
                      {row.moment}
                    </h3>
                  </div>
                  <div className="flex items-start gap-2.5 text-sm text-slate-500 md:col-span-4">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-600/80" />
                    <span>{row.others}</span>
                  </div>
                  <div className="flex items-start gap-2.5 text-sm font-medium text-[#0B111C] md:col-span-5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-800" />
                    <span>{row.cifrate}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECCIÓN 4: CONFIANZA VERIFICABLE EN VIVO (ENCLAVE TERMINAL 3) */}
        <section
          id="confianza"
          className="relative overflow-hidden bg-[#060A10] py-20 text-[#F5F3EE] sm:py-28"
        >
          <div
            aria-hidden="true"
            className="cifrate-grain pointer-events-none absolute inset-0 opacity-45"
          />

          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-300">
                  {t("03 · Confianza verificable", "03 · Verifiable trust")}
                </span>
                <h2 className="font-serif text-3xl font-medium leading-[1.08] tracking-tight text-white sm:text-5xl">
                  {t(
                    "No nos creas a nosotros. ",
                    "Don't just trust us. "
                  )}
                  <span className="italic text-teal-300">
                    {t("Verifícalo criptográficamente.", "Verify it cryptographically.")}
                  </span>
                </h2>
                <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                  {t(
                    "Cada identidad, credencial de espacio y sello de evidencia corre dentro de enclaves hardware de Terminal 3 (TEE). Ni siquiera nuestra base de datos guarda tus archivos, PINs o teléfonos en texto plano.",
                    "Every identity, space credential, and evidence seal executes inside Terminal 3 hardware enclaves (TEE). Not even our database stores your files, PINs, or phone numbers in plaintext."
                  )}
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-2 rounded-full bg-teal-500/15 px-5 py-2.5 text-xs font-bold text-teal-200 ring-1 ring-teal-400/30 transition hover:bg-teal-500/25"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {t("Abrir verificador público", "Open public verifier")}
                  </Link>
                  <Link
                    href="/vault/impact"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
                  >
                    {t("Auditoría y métricas T3N", "T3N live audit & metrics")}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Telemetría viva minimalista */}
              <div className="lg:col-span-6">
                <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm sm:p-8">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div>
                      <div className="text-xs font-bold text-white">
                        {t("Red Terminal 3 en Vivo", "Live Terminal 3 Network")}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {metrics?.t3Runtime.tenantDid
                          ? `${metrics.t3Runtime.tenantDid.slice(0, 28)}...`
                          : "T3N Testnet · cifrate-safety@0.1.0"}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {metrics?.t3Runtime.ready ? "ENCLAVE READY" : "LIVE"}
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-white/10 bg-[#05080F] p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("DIDs Únicos", "Unique DIDs")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics ? metrics.uniqueDidsTotal : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#05080F] p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Espacios Activos", "Active Spaces")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics?.spacesCount !== undefined
                          ? metrics.spacesCount
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#05080F] p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Operaciones TEE", "TEE Operations")}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-bold text-white">
                        {metrics ? metrics.invocationsCount : "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#05080F] p-4">
                      <div className="text-[11px] text-slate-400">
                        {t("Balance T3N", "T3N Balance")}
                      </div>
                      <div className="mt-1 truncate font-mono text-2xl font-bold text-teal-300">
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

        {/* SECCIÓN 5: CONVERSIÓN FINAL + INSTALACIÓN MÓVIL + LÍNEAS DE AYUDA */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <IosInstallBanner />

          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            {/* Cierre principal */}
            <div className="flex flex-col justify-between rounded-[2rem] bg-[#0B111C] p-8 text-white sm:p-10 lg:col-span-7">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-300">
                  <Smartphone className="h-3.5 w-3.5" />
                  {t("Web · iPhone PWA · Android APK v3.2", "Web · iPhone PWA · Android APK v3.2")}
                </span>
                <h2 className="font-serif text-3xl font-medium leading-tight sm:text-4xl">
                  {t(
                    "Protege tu círculo en menos de 30 segundos.",
                    "Protect your circle in under 30 seconds."
                  )}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-slate-300">
                  {t(
                    "Sin contraseñas que olvidar y sin dejar rastro en App Store (en iPhone agrégala directo desde Safari). En Android descarga nuestra APK nativa con cámara sin galería y vibración háptica.",
                    "Passwordless onboarding with zero App Store download history (add to Home Screen from Safari on iPhone). On Android, install our native APK with gallery-free camera and haptics."
                  )}
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleEnterApp}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F5F3EE] px-7 py-3.5 text-xs font-bold text-[#060A10] transition hover:bg-white"
                >
                  {t("Crear mi identidad gratis", "Create my free identity")}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="https://github.com/misterexcel/Cifrate/releases/latest"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3.5 text-xs font-semibold text-white transition hover:border-white/40 hover:bg-white/5"
                >
                  <Download className="h-3.5 w-3.5 text-teal-300" />
                  {t("Android APK v3.2", "Android APK v3.2")}
                </a>
              </div>
            </div>

            {/* Líneas de emergencia 1 toque */}
            <div className="rounded-[2rem] border border-slate-300/80 bg-white p-7 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  <Phone className="h-3.5 w-3.5" />
                  {region === "CL"
                    ? t("Ayuda Oficial · Chile", "Official Helplines · Chile")
                    : t("Emergencias · Global", "Emergency · Global")}
                </span>
                <button
                  type="button"
                  onClick={() => setRegion(region === "CL" ? "GLOBAL" : "CL")}
                  className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 hover:border-teal-700 hover:text-[#0B111C]"
                >
                  {region === "CL" ? "CL ⇄ Global" : "Global ⇄ CL"}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {t(
                  "Llamada directa en 1 toque incluso sin crear cuenta.",
                  "Direct one-tap call without needing an account."
                )}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {helplines.map((line) => (
                  <a
                    key={line.code}
                    href={line.telHref}
                    className="group rounded-2xl border border-slate-200 bg-[#F5F3EE] p-3.5 transition hover:border-teal-800 hover:bg-white"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-lg font-bold text-[#0B111C]">
                        {line.code}
                      </span>
                      <Phone className="h-3.5 w-3.5 text-teal-800 transition group-hover:scale-110" />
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

      {/* Footer editorial minimalista */}
      <footer className="border-t border-slate-300/80 bg-[#F5F3EE] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/cifrate-social-light.png"
              alt="Cifrate"
              className="h-7 w-7 rounded-lg border border-slate-300 object-cover"
            />
            <span className="text-xs font-medium text-slate-600">
              {t(
                "Cifrate · Seguridad Soberana en Terminal 3 TEE · Santiago, Chile",
                "Cifrate · Sovereign Safety on Terminal 3 TEE · Built in Chile"
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-500">
            <Link href="/verify" className="hover:text-[#0B111C]">
              {t("Verificar", "Verify")}
            </Link>
            <Link href="/privacy" className="hover:text-[#0B111C]">
              {t("Privacidad", "Privacy")}
            </Link>
            <Link href="/terms" className="hover:text-[#0B111C]">
              {t("Términos", "Terms")}
            </Link>
            <Link href="/vault/impact" className="hover:text-[#0B111C]">
              {t("Métricas T3", "T3 Metrics")}
            </Link>
            <button
              type="button"
              onClick={handleEnterApp}
              className="text-[#0B111C] underline underline-offset-4"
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
