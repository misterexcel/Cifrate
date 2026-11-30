"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  FileCheck2,
  Play,
  ShieldCheck,
  Sparkles,
  Users
} from "lucide-react";
import type {
  AgentPolicyDto,
  EmergencyEventDto,
  TrustedContactDto,
  UserProfileResponse,
  VerifyEvidenceResponse
} from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { clearEphemeralSession } from "@/lib/session";
import { encryptBufferAesGcm } from "@/lib/web-crypto";

const DRILL_DURATION_SECONDS = 120;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function GuidedDrillPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [contacts, setContacts] = useState<TrustedContactDto[]>([]);
  const [step1Done, setStep1Done] = useState(false);
  const [step2Policy, setStep2Policy] = useState<AgentPolicyDto | null>(null);
  const [step3Event, setStep3Event] = useState<EmergencyEventDto | null>(null);
  const [step4Verify, setStep4Verify] = useState<VerifyEvidenceResponse | null>(
    null
  );
  const [sealedHash, setSealedHash] = useState<string | null>(null);
  const [busyStep, setBusyStep] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(DRILL_DURATION_SECONDS);
  const [timerActive, setTimerActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completedCount =
    (step1Done ? 1 : 0) +
    (step2Policy ? 1 : 0) +
    (step3Event ? 1 : 0) +
    (step4Verify?.verified ? 1 : 0);

  const allCompleted = completedCount === 4;

  const loadInitialSession = useCallback(async () => {
    try {
      const [me, circle] = await Promise.all([
        apiClient.getProfile(),
        apiClient.listCircle()
      ]);
      setProfile(me);
      setContacts(circle.contacts);
    } catch (err) {
      clearEphemeralSession();
      setError(err instanceof Error ? err.message : "Sesión expirada");
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    void loadInitialSession();
  }, [loadInitialSession]);

  useEffect(() => {
    if (!timerActive || allCompleted) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerActive, allCompleted]);

  async function handleStep1() {
    setError(null);
    setBusyStep(1);
    setTimerActive(true);
    try {
      const [me, circle] = await Promise.all([
        apiClient.getProfile(),
        apiClient.listCircle()
      ]);
      setProfile(me);
      setContacts(circle.contacts);
      setStep1Done(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo verificar identidad"
      );
    } finally {
      setBusyStep(null);
    }
  }

  async function handleStep2() {
    setError(null);
    setBusyStep(2);
    setTimerActive(true);
    try {
      const policy = await apiClient.saveEmergencyPolicy({
        allowedActions: ["notify_circle", "seal_evidence"],
        defaultMode: "SIMULATION"
      });
      setStep2Policy(policy);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo delegar la política TEE"
      );
    } finally {
      setBusyStep(null);
    }
  }

  async function handleStep3() {
    setError(null);
    setBusyStep(3);
    setTimerActive(true);
    try {
      const ev = await apiClient.triggerEmergency({
        mode: "SIMULATION",
        action: "guided_drill_2min"
      });
      setStep3Event(ev);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo invocar Agent Command en simulación"
      );
    } finally {
      setBusyStep(null);
    }
  }

  async function handleStep4() {
    setError(null);
    setBusyStep(4);
    setTimerActive(true);
    try {
      const drillPayload = {
        schema: "cifrate-incident-log-v1",
        drill: true,
        recordedAt: new Date().toISOString(),
        category: "Simulacro Guiado 2 Minutos",
        location: "Santiago, Chile",
        narrative:
          "Registro de prueba E2EE generado durante simulacro guiado en enclave Terminal 3 sin exponer datos personales."
      };
      const bytes = new TextEncoder().encode(JSON.stringify(drillPayload));
      const pkg = await encryptBufferAesGcm(bytes);

      const sealed = await apiClient.sealEvidence({
        evidenceType: "DOCUMENT",
        mode: "SIMULATION",
        ciphertextBase64: pkg.ciphertextBase64,
        ivBase64: pkg.ivBase64,
        ciphertextHashSha256: pkg.ciphertextHashSha256
      });

      const verification = await apiClient.verifyEvidence({
        hash: sealed.ciphertextHashSha256
      });

      setSealedHash(sealed.ciphertextHashSha256);
      setStep4Verify(verification);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo sellar y verificar la evidencia de simulacro"
      );
    } finally {
      setBusyStep(null);
    }
  }

  const verifiedGuardians = contacts.filter(
    (c) => c.status === "VERIFIED"
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        <div className="flex items-center gap-2">
          <Link
            href="/vault"
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-white">
              Simulacro Guiado (2 min)
            </h1>
            <p className="text-xs text-slate-400">
              Prueba completa en modo SIMULATION · cero alertas reales
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 font-mono text-xs font-bold text-sky-300">
            <Clock className="h-3.5 w-3.5" />
            {formatTimer(secondsLeft)}
          </div>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">
              Progreso del simulacro
            </span>
            <span className="font-mono font-bold text-teal-300">
              {completedCount}/4 pasos
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-sky-400 transition-all duration-300"
              style={{ width: `${(completedCount / 4) * 100}%` }}
            />
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Paso 1 */}
        <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-300">
              1. Identidad Soberana & Círculo
            </span>
            {step1Done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          </div>
          <p className="text-xs text-slate-400">
            Valida tu <code className="text-sky-300">did:t3n</code> activo y el
            alcance de tu Círculo de Confianza ({verifiedGuardians}/5 guardianas
            verificadas).
          </p>
          {profile && (
            <p className="truncate rounded-lg bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-sky-300">
              {profile.didT3n}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyStep !== null}
              onClick={() => void handleStep1()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyStep === 1
                ? "Verificando..."
                : step1Done
                  ? "Reverificar Paso 1"
                  : "Verificar Identidad y Círculo"}
            </button>
            <Link
              href="/vault/circle"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <Users className="h-3.5 w-3.5" /> Círculo
            </Link>
          </div>
        </section>

        {/* Paso 2 */}
        <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-300">
              2. Delegar Política TEE (SIMULATION)
            </span>
            {step2Policy && (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <p className="text-xs text-slate-400">
            Firma una delegación granular con{" "}
            <code className="text-slate-200">fanOutGrant</code> para autorizar
            al agente en Terminal 3.
          </p>
          {step2Policy && (
            <div className="space-y-1 rounded-xl bg-slate-950 p-2.5 font-mono text-[11px]">
              <p className="truncate text-teal-300">
                MapKey: {step2Policy.t3MapKey}
              </p>
              <p className="truncate text-sky-300">
                Tx: {step2Policy.delegationTxHash ?? "registrada"}
              </p>
            </div>
          )}
          <button
            type="button"
            disabled={busyStep !== null}
            onClick={() => void handleStep2()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            {busyStep === 2
              ? "Delegando en TEE..."
              : step2Policy
                ? "Volver a Delegar Política"
                : "Delegar Política TEE"}
          </button>
        </section>

        {/* Paso 3 */}
        <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-300">
              3. Invocar Agente de Emergencia (SIMULATION)
            </span>
            {step3Event && (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <p className="text-xs text-slate-400">
            Ejecuta <code className="text-slate-200">trigger-emergency</code> en
            enclave TEE obteniendo recibo Merkle sin alertar contactos reales.
          </p>
          {step3Event && (
            <div className="space-y-1 rounded-xl bg-slate-950 p-2.5 font-mono text-[11px]">
              <p className="truncate text-teal-300">
                Invoke: {step3Event.t3InvokeId}
              </p>
              <p className="truncate text-sky-300">
                Merkle: {step3Event.merkleRoot}
              </p>
            </div>
          )}
          <button
            type="button"
            disabled={busyStep !== null}
            onClick={() => void handleStep3()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {busyStep === 3
              ? "Invocando Agent Command..."
              : step3Event
                ? "Re-ejecutar Simulacro TEE"
                : "Ejecutar Agente (SIMULATION)"}
          </button>
        </section>

        {/* Paso 4 */}
        <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-300">
              4. Sellar Bitácora E2EE + Verificar en /verify
            </span>
            {step4Verify?.verified && (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <p className="text-xs text-slate-400">
            Cifra una bitácora sintética en RAM (AES-256-GCM), sella su SHA-256
            en T3 y valida el recibo contra el endpoint público.
          </p>
          {sealedHash && step4Verify?.verified && (
            <div className="space-y-1 rounded-xl bg-slate-950 p-2.5 font-mono text-[11px]">
              <p className="truncate text-emerald-300">
                Estado: VERIFIED ({step4Verify.mode})
              </p>
              <p className="truncate text-slate-300">SHA-256: {sealedHash}</p>
            </div>
          )}
          <button
            type="button"
            disabled={busyStep !== null}
            onClick={() => void handleStep4()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {busyStep === 4
              ? "Cifrando, sellando y verificando..."
              : step4Verify?.verified
                ? "Repetir Sellado y Verificación"
                : "Sellar Bitácora y Verificar"}
          </button>
        </section>

        {allCompleted && sealedHash && (
          <section className="space-y-3 rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/30 p-4">
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-sm font-bold">
                ¡Simulacro de 2 minutos completado (4/4)!
              </h2>
            </div>
            <p className="text-xs text-emerald-100/90">
              Todas las operaciones consumieron trazabilidad verificable en
              Terminal 3 en modo <code className="font-mono">SIMULATION</code>{" "}
              sin disparar alertas reales.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/verify?hash=${encodeURIComponent(sealedHash)}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Abrir /verify
              </Link>
              <Link
                href="/vault/impact"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-slate-900 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-800"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Ver Impacto T3
              </Link>
            </div>
          </section>
        )}
      </main>

      <VaultNav />
    </div>
  );
}
