"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Camera,
  CheckCircle2,
  ChevronRight,
  Compass,
  FileCheck2,
  Layers,
  PlayCircle,
  ShieldCheck,
  Users
} from "lucide-react";
import type {
  EmergencyEventDto,
  EmergencyOverviewResponse,
  ExecutionMode,
  UserProfileResponse
} from "@cifrate/shared";
import { ChileHelplinesCard } from "@/components/ChileHelplinesCard";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { clearEphemeralSession } from "@/lib/session";

export default function VaultHomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [overview, setOverview] = useState<EmergencyOverviewResponse | null>(
    null
  );
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [lastReceipt, setLastReceipt] = useState<EmergencyEventDto | null>(null);
  const [busyAction, setBusyAction] = useState<"policy" | "trigger" | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [me, em] = await Promise.all([
        apiClient.getProfile(),
        apiClient.getEmergencyOverview()
      ]);
      setProfile(me);
      setOverview(em);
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
        `Política firmada y delegada en enclave TEE (modo por defecto: ${mode}).`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo firmar la política"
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
          "Simulacro ejecutado en enclave TEE (no se enviaron alertas reales)."
        );
      } else {
        const wa = ev.whatsappDispatch;
        const waText =
          wa && wa.attemptedCount > 0
            ? ` · WhatsApp: ${wa.deliveredCount}/${wa.attemptedCount} notificadas (modo ${wa.mode})`
            : " · Sin teléfonos WhatsApp vinculados aún";
        setStatusMessage(
          `Emergencia REAL activada en enclave TEE (${ev.notifiedGuardiansCount ?? 0} guardianas verificadas${waText}).`
        );
      }
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error ejecutando Agent Command"
      );
    } finally {
      setBusyAction(null);
    }
  }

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

        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">
                {t("Identidad Soberana Activa", "Active Sovereign Identity")}
              </span>
              <h1 className="mt-0.5 text-lg font-bold text-white">
                {t("Hola,", "Hello,")} {profile?.aliasPublic ?? "..."}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle variant="dark" />
              <ShieldCheck className="h-6 w-6 text-teal-400" />
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-400">
              {t("Tu DID (T3 Identity)", "Your DID (T3 Identity)")}
            </span>
            <p className="break-all font-mono text-xs text-sky-300">
              {profile?.didT3n ?? t("Cargando...", "Loading...")}
            </p>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                {t("Agente de Emergencia (TEE)", "Emergency Agent (TEE)")}
              </h2>
              <p className="text-[11px] text-slate-400">
                {t(
                  "Ejecuta políticas verificadas en enclave Terminal 3",
                  "Execute verified policies inside Terminal 3 enclave"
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
                SIMULATION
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

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleTriggerEmergency()}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50 ${
              mode === "REAL"
                ? "bg-rose-600 hover:bg-rose-500"
                : "bg-sky-600 hover:bg-sky-500"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            {busyAction === "trigger"
              ? t("Ejecutando en enclave TEE...", "Executing in TEE enclave...")
              : mode === "SIMULATION"
                ? t("Ejecutar Simulacro Seguro en TEE", "Run Safe Drill in TEE")
                : t("Activar Emergencia REAL", "Trigger REAL Emergency")}
          </button>

          <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <span className="text-[11px] text-slate-400">
              {overview?.activePolicy
                ? t("Política delegada activa en TEE", "Delegated policy active in TEE")
                : t("Sin política firmada aún", "No policy signed yet")}
            </span>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSavePolicy()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <FileCheck2 className="h-3.5 w-3.5 text-teal-400" />
              {busyAction === "policy"
                ? t("Firmando...", "Signing...")
                : overview?.activePolicy
                  ? t("Actualizar Política", "Update Policy")
                  : t("Firmar Política TEE", "Sign TEE Policy")}
            </button>
          </div>

          {lastReceipt && (
            <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>Último recibo TEE ({lastReceipt.mode})</span>
                <span>{lastReceipt.triggerSource}</span>
              </div>
              {lastReceipt.t3InvokeId && (
                <p className="truncate font-mono text-teal-300">
                  Invoke: {lastReceipt.t3InvokeId}
                </p>
              )}
              {lastReceipt.merkleRoot && (
                <p className="truncate font-mono text-sky-300">
                  Merkle: {lastReceipt.merkleRoot}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-2.5">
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
            className="flex items-center justify-between rounded-2xl border border-teal-400/40 bg-gradient-to-r from-teal-950/60 to-slate-900 p-4 transition hover:border-teal-300/70"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/20 p-2.5 text-teal-300">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Ecosistema · Mis Espacios", "Ecosystem · My Spaces")}
                </h2>
                <p className="text-xs text-slate-300">
                  {t(
                    "Protección, Familia, Vecinos, Clubes/DAOs y Empresas",
                    "Protection, Family, Neighbors, Clubs/DAOs & Enterprise"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-teal-300" />
          </Link>

          <Link
            href="/vault/journey"
            className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-slate-900 p-4 transition hover:border-amber-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-300">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Acompáñame (Trayecto Seguro)", "Accompany Me (Safe Journey)")}
                </h2>
                <p className="text-xs text-slate-400">
                  {t(
                    "Temporizador 15/30/60 min con escalamiento automático",
                    "15/30/60 min timer with automatic escalation"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/vault/circle"
            className="flex items-center justify-between rounded-2xl border border-teal-500/30 bg-slate-900 p-4 transition hover:border-teal-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/15 p-2.5 text-teal-300">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Círculo de Confianza", "Trusted Circle")}
                </h2>
                <p className="text-xs text-slate-400">
                  {profile
                    ? `${profile.verifiedContactsCount} ${t("de 5 guardianas verificadas (T3 Verify)", "of 5 verified guardians (T3 Verify)")}`
                    : t("Gestiona tus contactos autorizados", "Manage your authorized contacts")}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/vault/evidence"
            className="flex items-center justify-between rounded-2xl border border-indigo-500/30 bg-slate-900 p-4 transition hover:border-indigo-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-500/15 p-2.5 text-indigo-300">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Bóveda Forense E2EE", "E2EE Forensic Vault")}
                </h2>
                <p className="text-xs text-slate-400">
                  {t(
                    "Audio y foto cifrados en RAM + sello Merkle TEE",
                    "In-RAM encrypted audio & photo + TEE Merkle seal"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/vault/drill"
            className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-slate-900 p-4 transition hover:border-emerald-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-300">
                <PlayCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Simulacro Guiado (2 min)", "Guided Drill (2 min)")}
                </h2>
                <p className="text-xs text-slate-400">
                  {t(
                    "Recorrido paso a paso para organizaciones y evaluadores",
                    "Step-by-step walkthrough for organizations and judges"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/vault/credentials"
            className="flex items-center justify-between rounded-2xl border border-teal-500/30 bg-slate-900 p-4 transition hover:border-teal-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-500/15 p-2.5 text-teal-300">
                <BadgeCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Wallet de Credenciales (VCs)", "Verifiable Credential Wallet")}
                </h2>
                <p className="text-xs text-slate-400">
                  {t(
                    "Tus DIDs y credenciales verificables con QR (T3 Verify)",
                    "Your DIDs and QR-verifiable credentials (T3 Verify)"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/vault/impact"
            className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-sky-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-sky-500/15 p-2.5 text-sky-300">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {t("Impacto & Tracción T3", "T3 Impact & Traction")}
                </h2>
                <p className="text-xs text-slate-400">
                  {t(
                    "DIDs únicos, invocaciones y créditos verificables",
                    "Unique DIDs, invocations, and verifiable credits"
                  )}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>
        </section>

        <ChileHelplinesCard />
      </main>

      <VaultNav />
    </div>
  );
}
