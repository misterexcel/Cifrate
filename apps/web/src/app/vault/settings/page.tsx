"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Calculator,
  CheckCircle2,
  CloudSun,
  EyeOff,
  Fingerprint,
  LogOut,
  MailCheck,
  ShieldCheck,
  Unlink
} from "lucide-react";
import type { CamouflagePreset, UserProfileResponse } from "@cifrate/shared";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { getCamouflagePreset, setCamouflagePreset } from "@/lib/camouflage";
import { clearEphemeralSession } from "@/lib/session";

const PRESETS: Array<{
  id: CamouflagePreset;
  title: string;
  subtitle: string;
  hint: string;
  icon: typeof ShieldCheck;
}> = [
  {
    id: "NONE",
    title: "Desactivado (Web / App Cifrate)",
    subtitle: "Pantalla principal directa de Cifrate con acceso rápido.",
    hint: "Ideal si nadie revisa tu dispositivo.",
    icon: ShieldCheck
  },
  {
    id: "CLIMA_SANTIAGO",
    title: "Clima Santiago (En vivo Open-Meteo)",
    subtitle: "Muestra pronóstico real de Santiago y comunas de la RM.",
    hint: "Para entrar a Cifrate: toca 3 veces seguidas la tarjeta de temperatura.",
    icon: CloudSun
  },
  {
    id: "CALCULADORA",
    title: "Calculadora Estándar",
    subtitle: "Calculadora aritmética funcional sin rastros visibles.",
    hint: "Para entrar: escribe tu PIN y presiona «=» (o toca «C» 3 veces).",
    icon: Calculator
  }
];

export default function VaultSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [preset, setPreset] = useState<CamouflagePreset>("NONE");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setPreset(getCamouflagePreset());
    try {
      const me = await apiClient.getProfile();
      setProfile(me);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sesión expirada";
      if (msg.toLowerCase().includes("sesión") || msg.toLowerCase().includes("autentic")) {
        clearEphemeralSession();
        router.replace("/");
        return;
      }
      setError(msg);
    }
  }, [router]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSelectPreset(nextPreset: CamouflagePreset) {
    setError(null);
    setMessage(null);
    setSaving(true);
    setPreset(nextPreset);
    setCamouflagePreset(nextPreset);
    try {
      await apiClient.updateCamouflagePreset({ camouflagePreset: nextPreset });
      setMessage(
        nextPreset === "NONE"
          ? "Camuflaje desactivado. La pantalla inicial mostrará Cifrate."
          : `Camuflaje activado (${nextPreset === "CLIMA_SANTIAGO" ? "Clima Santiago" : "Calculadora"}).`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Guardado localmente, pero falló sincronización en servidor."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleLockAndPreview() {
    clearEphemeralSession();
    router.replace("/");
  }

  async function handleLinkGoogle(idToken: string) {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const res = await apiClient.linkGoogleAccount({ idToken });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              linkedEmailMasked: res.linkedEmailMasked,
              hasGoogleLinked: res.hasGoogleLinked
            }
          : prev
      );
      setMessage(
        `Correo (${res.linkedEmailMasked}) asociado a tu did:t3n para recuperación.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo vincular cuenta Google"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlinkGoogle() {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await apiClient.unlinkGoogleAccount();
      setProfile((prev) =>
        prev
          ? { ...prev, linkedEmailMasked: null, hasGoogleLinked: false }
          : prev
      );
      setMessage("Cuenta de Google desvinculada. Tu did:t3n vuelve a modo anónimo.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo desvincular cuenta"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-5 px-4 pb-24 pt-5">
        <div>
          <h1 className="text-lg font-bold text-white">
            Ajustes y Camuflaje Opcional
          </h1>
          <p className="text-xs text-slate-400">
            El camuflaje viene apagado por defecto. Actívalo aquí solo si necesitas ocultar la app en este dispositivo.
          </p>
        </div>

        {message && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            <EyeOff className="h-3.5 w-3.5 text-teal-400" /> Modo de Pantalla Inicial
          </div>

          {PRESETS.map((opt) => {
            const Icon = opt.icon;
            const selected = preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={saving}
                onClick={() => void handleSelectPreset(opt.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selected
                    ? "border-teal-400 bg-teal-950/30 shadow-lg shadow-teal-500/10"
                    : "border-slate-800 bg-slate-900 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`rounded-xl p-2.5 ${
                      selected
                        ? "bg-teal-500/20 text-teal-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">
                        {opt.title}
                      </span>
                      {selected && (
                        <span className="rounded-full bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold text-teal-300">
                          ACTIVO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300">{opt.subtitle}</p>
                    <p className="text-[11px] text-slate-400">{opt.hint}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <MailCheck className="h-4 w-4 text-teal-400" /> Cuenta de Google y Recuperación de DID
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            Asocia opcionalmente tu correo de Google para recuperar tu{" "}
            <code>did:t3n</code> en otro teléfono. Solo guardamos un hash SHA-256 (cero correo en claro).
          </p>

          {profile?.hasGoogleLinked ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs">
              <div>
                <div className="font-semibold text-emerald-300">
                  Asociado a Google
                </div>
                <div className="font-mono text-[11px] text-slate-300">
                  {profile.linkedEmailMasked ?? "Correo verificado"}
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleUnlinkGoogle()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-rose-500/50 hover:text-rose-200"
              >
                <Unlink className="h-3.5 w-3.5" /> Desvincular
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onCredential={handleLinkGoogle}
              text="continue_with"
            />
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Fingerprint className="h-4 w-4 text-sky-400" /> Tu Identidad Soberana
          </div>
          {profile ? (
            <div className="space-y-1 text-xs">
              <div className="text-slate-300">
                Alias: <strong className="text-white">{profile.aliasPublic}</strong>
              </div>
              <div className="break-all rounded-lg bg-slate-950 p-2 font-mono text-[11px] text-sky-300">
                {profile.didT3n}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Cargando perfil...</p>
          )}
        </section>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/vault/impact"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-semibold text-sky-300 hover:bg-slate-800"
          >
            <BarChart3 className="h-4 w-4" /> Métricas T3
          </Link>
          <button
            type="button"
            onClick={handleLockAndPreview}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 py-3 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
          >
            <LogOut className="h-4 w-4" /> Bloquear y Ver Inicio
          </button>
        </div>
      </main>

      <VaultNav />
    </div>
  );
}
