"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  FileCheck2,
  Layers,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users
} from "lucide-react";
import type {
  AlertSeverity,
  EmergencyEventDto,
  EmergencyOverviewResponse,
  ExecutionMode,
  SafeJourneyDto,
  SpaceAlertRuleDto,
  SpaceSummaryDto,
  UserProfileResponse
} from "@cifrate/shared";
import { ChileHelplinesCard } from "@/components/ChileHelplinesCard";
import { HoldToTriggerButton } from "@/components/HoldToTriggerButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { clearEphemeralSession } from "@/lib/session";

const SEVERITY_BTN: Record<AlertSeverity, string> = {
  CRITICAL: "bg-rose-600 hover:bg-rose-500 text-white",
  URGENT: "bg-amber-600 hover:bg-amber-500 text-white",
  INFO: "bg-emerald-600 hover:bg-emerald-500 text-white"
};

export default function VaultHomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [overview, setOverview] = useState<EmergencyOverviewResponse | null>(
    null
  );
  const [spaces, setSpaces] = useState<SpaceSummaryDto[]>([]);
  const [quickAlerts, setQuickAlerts] = useState<SpaceAlertRuleDto[]>([]);
  const [activeJourney, setActiveJourney] = useState<SafeJourneyDto | null>(
    null
  );
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [lastReceipt, setLastReceipt] = useState<EmergencyEventDto | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [me, em, sp, qa, jr] = await Promise.all([
        apiClient.getProfile(),
        apiClient.getEmergencyOverview(),
        apiClient.listSpaces(),
        apiClient.listQuickSpaceAlerts(),
        apiClient.getActiveJourney()
      ]);
      setProfile(me);
      setOverview(em);
      setSpaces(sp.spaces);
      setQuickAlerts(qa.alerts);
      setActiveJourney(jr.activeJourney);
      if (em.activePolicy) {
        setMode(em.activePolicy.defaultMode);
      }
      if (em.recentEvents[0]) {
        setLastReceipt(em.recentEvents[0]);
      }
    } catch (err) {
      clearEphemeralSession();
      setError(err instanceof Error ? err.message : "Sesión expirada");
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSavePolicy() {
    setError(null);
    setStatusMessage(null);
    setBusyAction("policy");
    try {
      await apiClient.saveEmergencyPolicy({
        allowedActions: ["notify_circle", "seal_evidence"],
        defaultMode: mode
      });
      setStatusMessage(
        t(
          `Protección automática activada (modo por defecto: ${mode === "SIMULATION" ? "Prueba" : "REAL"}).`,
          `Automatic protection enabled (default mode: ${mode}).`
        )
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo activar la protección automática"
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTriggerEmergency() {
    setError(null);
    setStatusMessage(null);
    setBusyAction("trigger");
    try {
      const ev = await apiClient.triggerEmergency({
        mode,
        action: mode === "SIMULATION" ? "simulation_drill" : "notify_circle"
      });
      setLastReceipt(ev);
      if (mode === "SIMULATION") {
        setStatusMessage(
          t(
            "Prueba segura completada (no se enviaron alertas reales).",
            "Safe test completed (no real alerts were sent)."
          )
        );
      } else {
        const wa = ev.whatsappDispatch;
        const waText =
          wa && wa.attemptedCount > 0
            ? ` · WhatsApp: ${wa.deliveredCount}/${wa.attemptedCount}`
            : "";
        setStatusMessage(
          t(
            `Emergencia REAL enviada (${ev.notifiedGuardiansCount ?? 0} guardianas verificadas${waText}).`,
            `REAL emergency dispatched (${ev.notifiedGuardiansCount ?? 0} verified guardians${waText}).`
          )
        );
      }
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error activando la alerta"
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTriggerQuickAlert(rule: SpaceAlertRuleDto) {
    setError(null);
    setStatusMessage(null);
    setBusyAction(rule.id);
    try {
      const res = await apiClient.triggerSpaceAlert(rule.spaceId, rule.id, {
        mode
      });
      if (mode === "SIMULATION") {
        setStatusMessage(
          t(
            `Prueba de "${rule.title}" (${rule.spaceName}) completada sin notificar a contactos.`,
            `Test for "${rule.title}" (${rule.spaceName}) completed without alerting contacts.`
          )
        );
      } else {
        setStatusMessage(
          t(
            `Alerta "${rule.title}" enviada a ${rule.spaceName} (${res.notifiedCount} destinatario(s)).`,
            `Alert "${rule.title}" sent to ${rule.spaceName} (${res.notifiedCount} recipient(s)).`
          )
        );
      }
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo disparar la alerta"
      );
    } finally {
      setBusyAction(null);
    }
  }

  // Checklist de onboarding (se oculta automáticamente al completar 3/3)
  const stepSpaceDone = spaces.length > 0;
  const stepAlertsDone = quickAlerts.length > 0;
  const stepDrillDone =
    Boolean(overview?.activePolicy) || (overview?.recentEvents.length ?? 0) > 0;
  const completedSteps = [stepSpaceDone, stepAlertsDone, stepDrillDone].filter(
    Boolean
  ).length;
  const showChecklist = profile !== null && completedSteps < 3;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Cabecera limpia y humana */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t("Protección activa", "Protection active")}
              </span>
              <h1 className="mt-0.5 text-lg font-bold text-white">
                {t("Hola,", "Hello,")} {profile?.aliasPublic ?? "..."}
              </h1>
            </div>
            <LanguageToggle variant="dark" />
          </div>

          <details className="mt-3 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2">
            <summary className="cursor-pointer text-[11px] font-medium text-slate-400 hover:text-slate-200">
              {t(
                "Ver identidad y prueba criptográfica",
                "View identity & cryptographic proof"
              )}
            </summary>
            <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2 text-[10px]">
              <div>
                <span className="uppercase tracking-wider text-slate-500">
                  DID (T3 Identity)
                </span>
                <p className="break-all font-mono text-sky-300">
                  {profile?.didT3n ?? "..."}
                </p>
              </div>
              {lastReceipt?.merkleRoot && (
                <div>
                  <span className="uppercase tracking-wider text-slate-500">
                    {t("Último sello verificable", "Latest verifiable seal")} (
                    {lastReceipt.mode})
                  </span>
                  <p className="truncate font-mono text-teal-300">
                    {lastReceipt.merkleRoot}
                  </p>
                </div>
              )}
            </div>
          </details>
        </section>

        {/* Banner de Trayecto Acompáñame activo */}
        {activeJourney && (
          <Link
            href="/vault/journey"
            className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-950/30 p-3.5 transition hover:border-amber-400"
          >
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-amber-500/20 p-2 text-amber-300">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-100">
                  {t("Trayecto Acompáñame activo", "Safe Journey in progress")}
                </p>
                <p className="text-[11px] text-amber-200/80">
                  {activeJourney.spaceName
                    ? `${activeJourney.spaceName} · `
                    : ""}
                  {activeJourney.durationMinutes} min ·{" "}
                  {t("Toca para confirmar llegada o +15 min", "Tap to check in or +15 min")}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-amber-300" />
          </Link>
        )}

        {/* Checklist guiado de onboarding (solo hasta completar 3/3) */}
        {showChecklist && (
          <section className="space-y-2.5 rounded-2xl border border-teal-500/30 bg-slate-900 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t("Completa tu seguridad", "Complete your safety setup")}
              </span>
              <span className="rounded-full bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-200">
                {completedSteps}/3
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              <Link
                href="/vault/spaces"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 hover:border-teal-500/40"
              >
                <span className={stepSpaceDone ? "text-slate-400 line-through" : "text-slate-100"}>
                  1. {t("Crea o revisa tus Espacios", "Create or review your Spaces")}
                </span>
                {stepSpaceDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                )}
              </Link>
              <Link
                href="/vault/spaces?tab=alerts"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 hover:border-teal-500/40"
              >
                <span className={stepAlertsDone ? "text-slate-400 line-through" : "text-slate-100"}>
                  2. {t("Activa las alertas de tus espacios", "Enable alerts for your spaces")}
                </span>
                {stepAlertsDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                )}
              </Link>
              <Link
                href="/vault/drill"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 hover:border-teal-500/40"
              >
                <span className={stepDrillDone ? "text-slate-400 line-through" : "text-slate-100"}>
                  3. {t("Haz una prueba segura (sin avisar a nadie)", "Run a safe drill (alerts nobody)")}
                </span>
                {stepDrillDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                )}
              </Link>
            </div>
          </section>
        )}

        {/* Acciones rápidas de tus Espacios */}
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
                <Bell className="h-4 w-4 text-teal-400" />
                {t("Alertas Rápidas", "Quick Alerts")}
              </h2>
              <p className="text-[11px] text-slate-400">
                {mode === "SIMULATION"
                  ? t(
                      "Modo prueba: nada se envía a tus contactos",
                      "Test mode: nothing is sent to contacts"
                    )
                  : t(
                      "Modo REAL: mantiene 2s en alertas críticas",
                      "REAL mode: hold 2s on critical alerts"
                    )}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-950 p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("SIMULATION")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "SIMULATION"
                    ? "bg-sky-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("PRUEBA", "TEST")}
              </button>
              <button
                type="button"
                onClick={() => setMode("REAL")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "REAL"
                    ? "bg-rose-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                REAL
              </button>
            </div>
          </div>

          {quickAlerts.length > 0 ? (
            <div className="space-y-2">
              {quickAlerts.slice(0, 6).map((rule) => {
                const useHold = mode === "REAL" && rule.requiresHold;
                return (
                  <div
                    key={rule.id}
                    className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-semibold text-teal-300">
                        {rule.spaceName}
                      </span>
                      <span className="text-slate-500">
                        {rule.channel === "WHATSAPP_AND_PUSH"
                          ? "WhatsApp + Push"
                          : "Push"}
                      </span>
                    </div>
                    <HoldToTriggerButton
                      requireHold={useHold}
                      disabled={busyAction !== null}
                      onTrigger={() => void handleTriggerQuickAlert(rule)}
                      holdHint={t(
                        "Mantén presionado 2s para enviar",
                        "Hold 2s to send"
                      )}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                        mode === "SIMULATION"
                          ? "bg-sky-600 text-white hover:bg-sky-500"
                          : SEVERITY_BTN[rule.severity]
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {rule.severity === "INFO" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : rule.severity === "CRITICAL" ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {busyAction === rule.id
                          ? t("Enviando...", "Sending...")
                          : mode === "SIMULATION"
                            ? `${t("Probar:", "Test:")} ${rule.title}`
                            : rule.title}
                      </span>
                    </HoldToTriggerButton>
                  </div>
                );
              })}

              <Link
                href="/vault/spaces?tab=alerts"
                className="block pt-1 text-center text-[11px] font-semibold text-teal-300 hover:text-teal-200"
              >
                {t(
                  "Administrar alertas de tus espacios →",
                  "Manage space alerts →"
                )}
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-3 text-center">
                <p className="text-xs font-semibold text-slate-200">
                  {t(
                    "Personaliza alertas según cada espacio",
                    "Customize alerts for each space"
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {t(
                    "Activa alertas para Protección, Familia, Vecinos, Club o Empresa y aparecerán aquí.",
                    "Enable alerts for Protection, Family, Neighbors, Club or Enterprise and they will appear here."
                  )}
                </p>
                <Link
                  href="/vault/spaces?tab=alerts"
                  className="mt-2.5 inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white hover:bg-teal-500"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("Configurar alertas en Espacios", "Configure alerts in Spaces")}
                </Link>
              </div>

              <HoldToTriggerButton
                requireHold={mode === "REAL"}
                disabled={busyAction !== null}
                onTrigger={() => void handleTriggerEmergency()}
                holdHint={t(
                  "Mantén presionado 2s para enviar emergencia",
                  "Hold 2s to trigger emergency"
                )}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold text-white shadow-lg transition disabled:opacity-50 ${
                  mode === "REAL"
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-sky-600 hover:bg-sky-500"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" />
                  {busyAction === "trigger"
                    ? t("Enviando...", "Sending...")
                    : mode === "SIMULATION"
                      ? t("Ejecutar prueba segura", "Run safe test")
                      : t("SOS de respaldo (Círculo)", "Backup SOS (Circle)")}
                </span>
              </HoldToTriggerButton>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <span className="text-[11px] text-slate-400">
              {overview?.activePolicy
                ? t("Protección automática activa", "Automatic protection active")
                : t("Protección automática pendiente", "Automatic protection pending")}
            </span>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSavePolicy()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <FileCheck2 className="h-3.5 w-3.5 text-teal-400" />
              {busyAction === "policy"
                ? t("Activando...", "Enabling...")
                : overview?.activePolicy
                  ? t("Actualizar", "Update")
                  : t("Activar respaldo", "Enable backup")}
            </button>
          </div>
        </section>

        {/* Accesos rápidos compactos (2x2) */}
        <section className="grid grid-cols-2 gap-2.5">
          <Link
            href="/vault/guardian"
            className="flex items-center justify-between rounded-2xl border border-sky-400/40 bg-gradient-to-r from-sky-950/60 to-slate-900 p-4 transition hover:border-sky-300/70"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-sky-500/20 p-2.5 text-sky-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Bóveda Privada & Guardian AI", "Private Vault & Guardian AI")}
                </h2>
                <p className="text-xs text-slate-300">
                  {t(
                    "Salud, ubicaciones, horarios y permisos granulares T3N KV",
                    "Health, locations, schedule & granular T3N KV permissions"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-sky-300" />
          </Link>

          <Link
            href="/vault/spaces"
            className="rounded-2xl border border-teal-500/30 bg-slate-900 p-3.5 transition hover:border-teal-400/60"
          >
            <div className="mb-2 inline-flex rounded-xl bg-teal-500/15 p-2 text-teal-300">
              <Layers className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-white">
              {t("Mis Espacios", "My Spaces")}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {spaces.length} {t("activos", "active")}
            </p>
          </Link>

          <Link
            href="/vault/journey"
            className="rounded-2xl border border-amber-500/30 bg-slate-900 p-3.5 transition hover:border-amber-400/60"
          >
            <div className="mb-2 inline-flex rounded-xl bg-amber-500/15 p-2 text-amber-300">
              <Compass className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-white">
              {t("Acompáñame", "Safe Journey")}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {t("Trayecto 15/30/60m", "15/30/60m timer")}
            </p>
          </Link>

          <Link
            href="/vault/drill"
            className="rounded-2xl border border-emerald-500/30 bg-slate-900 p-3.5 transition hover:border-emerald-400/60"
          >
            <div className="mb-2 inline-flex rounded-xl bg-emerald-500/15 p-2 text-emerald-300">
              <PlayCircle className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-white">
              {t("Simulacro 2 min", "2-Min Drill")}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {t("Práctica guiada", "Guided walkthrough")}
            </p>
          </Link>

          <Link
            href="/vault/credentials"
            className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 transition hover:border-teal-400/60"
          >
            <div className="mb-2 inline-flex rounded-xl bg-indigo-500/15 p-2 text-indigo-300">
              <BadgeCheck className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-white">
              {t("Credenciales", "Credentials")}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {t("Wallet VC + QR", "VC Wallet + QR")}
            </p>
          </Link>
        </section>

        {/* Enlaces secundarios discretos */}
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/vault/circle"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 py-2 text-[11px] font-semibold text-slate-300 hover:border-slate-700 hover:text-white"
          >
            <Users className="h-3.5 w-3.5 text-rose-400" />
            {t("Guardianas WhatsApp", "WhatsApp Guardians")}
          </Link>
          <Link
            href="/vault/impact"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 py-2 text-[11px] font-semibold text-slate-300 hover:border-slate-700 hover:text-white"
          >
            <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
            {t("Impacto T3", "T3 Impact")}
          </Link>
        </div>

        <ChileHelplinesCard compact />
      </main>

      <VaultNav />
    </div>
  );
}
