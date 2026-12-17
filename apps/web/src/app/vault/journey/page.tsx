"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Layers,
  PlusCircle,
  ShieldCheck,
  XCircle
} from "lucide-react";
import type {
  ActiveJourneyResponse,
  ExecutionMode,
  SpaceSummaryDto
} from "@cifrate/shared";
import { ChileHelplinesCard } from "@/components/ChileHelplinesCard";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";

const DURATIONS: Array<15 | 30 | 60> = [15, 30, 60];

function formatRemaining(expiresAtIso: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000)
  );
  const mm = String(Math.floor(diffSec / 60)).padStart(2, "0");
  const ss = String(diffSec % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function SafeJourneyPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [data, setData] = useState<ActiveJourneyResponse | null>(null);
  const [spaces, setSpaces] = useState<SpaceSummaryDto[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>("");
  const [duration, setDuration] = useState<15 | 30 | 60>(15);
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [pin, setPin] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadJourneys = useCallback(async () => {
    try {
      const [res, sp] = await Promise.all([
        apiClient.getActiveJourney(),
        apiClient.listSpaces()
      ]);
      setData(res);
      setSpaces(sp.spaces);
      setSelectedSpaceId((prev) => prev || sp.spaces[0]?.id || "");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando trayecto";
      if (msg.toLowerCase().includes("sesión") || msg.toLowerCase().includes("autentic")) {
        router.replace("/");
        return;
      }
      setError(msg);
    }
  }, [router]);

  useEffect(() => {
    void loadJourneys();
  }, [loadJourneys]);

  useEffect(() => {
    if (!data?.activeJourney) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [data?.activeJourney]);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await apiClient.startJourney({
        durationMinutes: duration,
        mode,
        spaceId: selectedSpaceId || undefined
      });
      setFeedback(
        `Trayecto Acompáñame iniciado (${duration} min · modo ${mode}).`
      );
      await loadJourneys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.activeJourney) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiClient.checkinJourney(data.activeJourney.id, { pin });
      setPin("");
      setFeedback(res.message);
      await loadJourneys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PIN inválido");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!data?.activeJourney) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await apiClient.cancelJourney(data.activeJourney.id);
      setFeedback("Trayecto cancelado.");
      await loadJourneys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cancelar");
    } finally {
      setBusy(false);
    }
  }

  async function handleExtend(addMinutes: 15 | 30 = 15) {
    if (!data?.activeJourney) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await apiClient.extendJourney(data.activeJourney.id, { addMinutes });
      setFeedback(
        t(
          `Se agregaron +${addMinutes} minutos al trayecto.`,
          `Added +${addMinutes} minutes to your journey.`
        )
      );
      await loadJourneys();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo extender el trayecto"
      );
    } finally {
      setBusy(false);
    }
  }

  const active = data?.activeJourney ?? null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/vault"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-white">
                {t("Acompáñame (Trayecto Seguro)", "Accompany Me (Safe Journey)")}
              </h1>
              <p className="text-xs text-slate-400">
                {t(
                  "Si no confirmas tu llegada a tiempo, el Agente TEE escala la alerta",
                  "If you do not check in on time, the TEE Agent escalates the alert"
                )}
              </p>
            </div>
          </div>
          <LanguageToggle variant="dark" />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {feedback && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{feedback}</span>
          </div>
        )}

        {active ? (
          <section className="space-y-4 rounded-2xl border border-amber-500/40 bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Clock className="h-4 w-4" /> Trayecto Activo ({active.mode})
              </span>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                {active.durationMinutes} min
              </span>
            </div>

            {active.spaceName && (
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-teal-400" />
                  {t("Acompaña:", "Monitored by:")}{" "}
                  <strong className="text-white">{active.spaceName}</strong>
                </span>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-slate-950 py-5 text-center">
              <div className="font-mono text-5xl font-bold tracking-tight text-white">
                {formatRemaining(active.expiresAt, nowMs)}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Tiempo restante antes de alerta automática
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExtend(15)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/50 disabled:opacity-50"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {t("+15 min (necesito más tiempo)", "+15 min (need more time)")}
              </button>
            </div>

            <form onSubmit={handleCheckin} className="space-y-3">
              <label className="block text-xs text-slate-300">
                {t(
                  "Ingresa tu PIN para confirmar que llegaste bien",
                  "Enter your PIN to confirm you arrived safely"
                )}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4,8}"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-center text-lg tracking-[0.4em] text-white outline-none focus:border-teal-500"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
                >
                  {busy ? t("Validando...", "Validating...") : t("Llegué bien", "I arrived safely")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancel()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-3 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                >
                  <XCircle className="h-4 w-4" /> {t("Cancelar", "Cancel")}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <form
            onSubmit={handleStart}
            className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            {spaces.length > 0 && (
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  {t(
                    "¿Qué espacio te acompaña en este trayecto?",
                    "Which space accompanies you on this journey?"
                  )}
                </label>
                <select
                  value={selectedSpaceId}
                  onChange={(e) => setSelectedSpaceId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-amber-400"
                >
                  {spaces.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.membersCount} {t("miembros", "members")})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                {t("Duración estimada del trayecto", "Estimated journey duration")}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDuration(mins)}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                      duration === mins
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Modo de ejecución en Terminal 3
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("SIMULATION")}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    mode === "SIMULATION"
                      ? "border-sky-400 bg-sky-500/20 text-sky-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  SIMULATION (Prueba)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("REAL")}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    mode === "REAL"
                      ? "border-rose-400 bg-rose-500/20 text-rose-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  REAL (Círculo)
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-bold text-white transition hover:bg-amber-500 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy
                ? t("Iniciando en TEE...", "Starting in TEE...")
                : t("Iniciar Acompáñame", "Start Safe Journey")}
            </button>
          </form>
        )}

        {data && data.recentJourneys.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Historial Reciente
            </h2>
            {data.recentJourneys.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-200">
                    {item.durationMinutes} min · {item.mode}
                    {item.spaceName ? ` · ${item.spaceName}` : ""}
                  </span>
                  {item.t3ReceiptId && (
                    <p className="font-mono text-[10px] text-slate-400">
                      TEE: {item.t3ReceiptId.slice(0, 22)}...
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {item.status}
                </span>
              </div>
            ))}
          </section>
        )}

        <ChileHelplinesCard compact />
      </main>

      <VaultNav />
    </div>
  );
}
