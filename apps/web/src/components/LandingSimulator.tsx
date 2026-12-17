"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  CloudSun,
  EyeOff,
  Lock,
  PlusCircle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import { HoldToTriggerButton } from "@/components/HoldToTriggerButton";
import { useI18n } from "@/lib/i18n";

type SimTab = "alerts" | "duress" | "journey";
type SimSpace = "PROTECTION" | "FAMILY" | "NEIGHBORS" | "ENTERPRISE";

interface LandingSimulatorProps {
  onEnterApp: () => void;
}

export function LandingSimulator({ onEnterApp }: LandingSimulatorProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<SimTab>("duress");
  const [space, setSpace] = useState<SimSpace>("PROTECTION");
  const [alertFired, setAlertFired] = useState<string | null>(null);
  const [duressState, setDuressState] = useState<"locked" | "normal" | "decoy">(
    "locked"
  );
  const [secondsLeft, setSecondsLeft] = useState(14 * 60 + 48);

  useEffect(() => {
    if (tab !== "journey") return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 14 * 60 + 48));
    }, 1000);
    return () => clearInterval(id);
  }, [tab]);

  const spaceConfig: Record<
    SimSpace,
    {
      label: string;
      alertTitle: string;
      channel: string;
      requireHold: boolean;
      result: string;
      accent: string;
      btnClass: string;
    }
  > = {
    PROTECTION: {
      label: t("Protección", "Protection"),
      alertTitle: t("SOS Silencioso", "Silent SOS"),
      channel: "WhatsApp + Push · 3 guardianas",
      requireHold: true,
      result: t(
        "Alerta sellada en TEE y enviada a 3 guardianas verificadas.",
        "TEE-sealed alert sent to 3 verified guardians."
      ),
      accent: "text-rose-300",
      btnClass: "bg-rose-600 hover:bg-rose-500 text-white"
    },
    FAMILY: {
      label: t("Familia", "Family"),
      alertTitle: t("Llegué bien", "Arrived safely"),
      channel: t("Push discreto · 6 miembros", "Discreet Push · 6 members"),
      requireHold: false,
      result: t(
        "Check-in «Llegué bien» enviado a tu espacio familiar.",
        "«Arrived safely» check-in sent to your family space."
      ),
      accent: "text-emerald-300",
      btnClass: "bg-emerald-600 hover:bg-emerald-500 text-white"
    },
    NEIGHBORS: {
      label: t("Vecinos", "Neighbors"),
      alertTitle: t("Alerta Barrial", "Neighborhood Alert"),
      channel: t("Push inmediato · 42 vecinos", "Instant Push · 42 neighbors"),
      requireHold: true,
      result: t(
        "Aviso barrial verificado con DID enviado a la cuadra.",
        "DID-verified neighborhood alert broadcast to the block."
      ),
      accent: "text-amber-300",
      btnClass: "bg-amber-600 hover:bg-amber-500 text-white"
    },
    ENTERPRISE: {
      label: t("Empresa", "Enterprise"),
      alertTitle: t("Seguridad en Terreno", "Field Safety SOS"),
      channel: t("Solo Admins · Cumplimiento", "Admins only · Compliance"),
      requireHold: true,
      result: t(
        "Reporte urgente enviado solo al comité de seguridad.",
        "Urgent alert dispatched exclusively to safety admins."
      ),
      accent: "text-indigo-300",
      btnClass: "bg-indigo-600 hover:bg-indigo-500 text-white"
    }
  };

  const currentSpace = spaceConfig[space];
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="relative mx-auto w-full max-w-[365px]">
      {/* Halo atmosférico controlado */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[3.5rem] bg-gradient-to-tr from-teal-500/20 via-transparent to-amber-400/15 blur-2xl"
      />

      {/* Marco táctil del dispositivo */}
      <div className="relative rounded-[2.9rem] border border-white/15 bg-[#0C111B] p-3 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
        {/* Isla dinámica */}
        <div className="mx-auto mb-3 flex h-5 w-24 items-center justify-center rounded-full bg-black/90">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
        </div>

        {/* Pantalla interna */}
        <div className="overflow-hidden rounded-[2.15rem] border border-white/10 bg-[#070B12] text-slate-100">
          {/* Selector de demo interactiva */}
          <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-white/[0.03] p-1.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => {
                setTab("duress");
                setDuressState("locked");
              }}
              className={`rounded-xl py-2 transition ${
                tab === "duress"
                  ? "bg-white text-[#070B12] shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t("Coacción", "Duress")}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("alerts");
                setAlertFired(null);
              }}
              className={`rounded-xl py-2 transition ${
                tab === "alerts"
                  ? "bg-white text-[#070B12] shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t("Alertas", "Alerts")}
            </button>
            <button
              type="button"
              onClick={() => setTab("journey")}
              className={`rounded-xl py-2 transition ${
                tab === "journey"
                  ? "bg-white text-[#070B12] shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t("Acompáñame", "Journey")}
            </button>
          </div>

          {/* TAB 1: DEMO PIN DE COACCIÓN */}
          {tab === "duress" && (
            <div className="min-h-[345px] p-4">
              {duressState === "locked" && (
                <div className="flex h-full flex-col justify-between space-y-4">
                  <div className="space-y-1.5 pt-1 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/10 text-teal-300">
                      <Lock className="h-4 w-4" />
                    </div>
                    <p className="text-xs font-bold text-white">
                      {t(
                        "Prueba la diferencia entre dos PINs",
                        "Try the difference between two PINs"
                      )}
                    </p>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      {t(
                        "Elige qué ocurre si alguien te obliga a abrir tu teléfono.",
                        "See what happens if someone forces you to unlock."
                      )}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setDuressState("decoy")}
                      className="group flex w-full items-center justify-between rounded-2xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-3 text-left transition hover:bg-amber-500/20"
                    >
                      <div>
                        <span className="block text-xs font-bold text-amber-200">
                          {t("Probar PIN de Coacción", "Try Duress PIN")}
                        </span>
                        <span className="text-[10px] text-amber-200/70">
                          {t(
                            "Oculta la app · Avisa en silencio",
                            "Hides the app · Silent alert"
                          )}
                        </span>
                      </div>
                      <EyeOff className="h-4 w-4 text-amber-300 transition group-hover:scale-110" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDuressState("normal")}
                      className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-left transition hover:bg-white/[0.08]"
                    >
                      <div>
                        <span className="block text-xs font-bold text-white">
                          {t("Probar PIN Normal", "Try Normal PIN")}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {t(
                            "Abre tus espacios y bóveda",
                            "Opens your spaces & vault"
                          )}
                        </span>
                      </div>
                      <ShieldCheck className="h-4 w-4 text-teal-400" />
                    </button>
                  </div>

                  <p className="text-center font-mono text-[10px] text-slate-500">
                    {t(
                      "Simulación interactiva · Cero datos guardados",
                      "Interactive demo · Zero data stored"
                    )}
                  </p>
                </div>
              )}

              {duressState === "decoy" && (
                <div className="space-y-3">
                  {/* Pantalla fachada Clima Santiago */}
                  <div className="rounded-2xl bg-gradient-to-br from-sky-500 via-sky-600 to-blue-700 p-4 text-white shadow-inner">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-100">
                          Clima Santiago
                        </div>
                        <div className="mt-0.5 text-3xl font-light tracking-tight">
                          22°
                        </div>
                        <div className="text-[11px] text-sky-100">
                          {t("Despejado · UV Moderado", "Clear · Moderate UV")}
                        </div>
                      </div>
                      <CloudSun className="h-11 w-11 text-amber-200" />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/20 pt-2.5 text-center text-[10px] text-sky-50">
                      <div>16:00 · 23°</div>
                      <div>19:00 · 19°</div>
                      <div>22:00 · 14°</div>
                    </div>
                  </div>

                  {/* Lo que ocurre en segundo plano */}
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      {t("Invisible para el agresor:", "Invisible to coerced viewer:")}
                    </div>
                    <p className="mt-1 leading-relaxed text-emerald-100/90">
                      {t(
                        "En segundo plano ya se notificó a tus 3 guardianas por WhatsApp + Push y quedó sellado en enclave TEE.",
                        "In the background, 3 guardians were silently alerted via WhatsApp + Push and sealed in the TEE enclave."
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDuressState("locked")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/[0.08]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t("Reiniciar demo", "Reset demo")}
                  </button>
                </div>
              )}

              {duressState === "normal" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-teal-500/30 bg-teal-950/30 p-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                        {t("Bóveda desbloqueada", "Vault unlocked")}
                      </span>
                      <p className="text-xs font-bold text-white">
                        {t("3 espacios activos", "3 active spaces")}
                      </p>
                    </div>
                    <ShieldCheck className="h-6 w-6 text-teal-400" />
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                      <span>{t("Mi Círculo de Protección", "Protection Circle")}</span>
                      <span className="font-mono text-[10px] text-rose-300">
                        SOS · 3/5
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                      <span>{t("Familia Martínez", "Family Group")}</span>
                      <span className="font-mono text-[10px] text-emerald-300">
                        Check-in · 6/15
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                      <span>{t("Vecinos Cuadra 4", "Block 4 Neighbors")}</span>
                      <span className="font-mono text-[10px] text-amber-300">
                        QR · 42/100
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onEnterApp}
                      className="flex-1 rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-500"
                    >
                      {t("Crear la mía ahora", "Create mine now")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuressState("locked")}
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-slate-300 hover:bg-white/[0.08]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ALERTAS POR ESPACIO + HOLD TO TRIGGER */}
          {tab === "alerts" && (
            <div className="min-h-[345px] space-y-3.5 p-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
                  <Bell className="h-3.5 w-3.5 text-teal-400" />
                  {t("Elige un espacio", "Choose a space")}
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  v3.2
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(spaceConfig) as SimSpace[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setSpace(sp);
                      setAlertFired(null);
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                      space === sp
                        ? "border-teal-400/60 bg-teal-500/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                    }`}
                  >
                    {spaceConfig[sp].label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className={`font-bold ${currentSpace.accent}`}>
                    {currentSpace.label}
                  </span>
                  <span className="text-slate-400">{currentSpace.channel}</span>
                </div>

                <HoldToTriggerButton
                  requireHold={currentSpace.requireHold}
                  holdDurationMs={1400}
                  onTrigger={() => setAlertFired(currentSpace.result)}
                  holdHint={t(
                    "Mantén presionado 1.5s para probar",
                    "Hold 1.5s to test"
                  )}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-bold transition ${currentSpace.btnClass}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {currentSpace.requireHold ? (
                      <ShieldAlert className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {currentSpace.alertTitle}
                  </span>
                </HoldToTriggerButton>
              </div>

              {alertFired ? (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-2.5 text-[11px] text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{alertFired}</span>
                </div>
              ) : (
                <p className="text-center text-[11px] text-slate-400">
                  {currentSpace.requireHold
                    ? t(
                        "Las alertas críticas piden mantener presionado para evitar falsas alarmas.",
                        "Critical alerts require a press-and-hold to prevent accidental taps."
                      )
                    : t(
                        "Los check-ins familiares se envían en un solo toque.",
                        "Family check-ins send in a single tap."
                      )}
                </p>
              )}
            </div>
          )}

          {/* TAB 3: ACOMPAÑAME EN VIVO */}
          {tab === "journey" && (
            <div className="min-h-[345px] space-y-3.5 p-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                  <Clock className="h-3.5 w-3.5" />
                  {t("Trayecto a casa", "Trip home")}
                </span>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {t("Espacio: Familia", "Space: Family")}
                </span>
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] py-5 text-center">
                <div className="font-mono text-4xl font-bold tracking-tight text-white">
                  {mm}:{ss}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {t(
                    "Si el reloj llega a 00:00, el servidor avisa solo.",
                    "If the clock hits 00:00, the server alerts automatically."
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setSecondsLeft((prev) => prev + 15 * 60)}
                  className="mt-3 inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  {t("+15 min ahora", "+15 min now")}
                </button>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-slate-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>
                  {t(
                    "Funciona incluso si pierdes señal o te apagan el teléfono: el vigilante corre en el servidor.",
                    "Works even if you lose signal or your phone is turned off: the watchdog runs server-side."
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
