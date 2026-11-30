"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BellOff,
  Calculator,
  CheckCircle2,
  CloudSun,
  EyeOff,
  Fingerprint,
  LogOut,
  MailCheck,
  Send,
  ShieldCheck,
  Unlink
} from "lucide-react";
import type { CamouflagePreset, UserProfileResponse } from "@cifrate/shared";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { getCamouflagePreset, setCamouflagePreset } from "@/lib/camouflage";
import { useI18n } from "@/lib/i18n";
import { clearEphemeralSession } from "@/lib/session";
import {
  getCurrentPushSubscription,
  isWebPushSupported,
  subscribeBrowserPush,
  unsubscribeBrowserPush
} from "@/lib/web-push";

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
  const { t } = useI18n();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [preset, setPreset] = useState<CamouflagePreset>("NONE");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushServerEnabled, setPushServerEnabled] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [pushSubscribedDevices, setPushSubscribedDevices] = useState(0);
  const [thisDeviceSubscribed, setThisDeviceSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const loadSettings = useCallback(async () => {
    setPreset(getCamouflagePreset());
    const supported = isWebPushSupported();
    setPushSupported(supported);

    try {
      const [me, pubKeyRes, statusRes, currentSub] = await Promise.all([
        apiClient.getProfile(),
        apiClient.getPushPublicKey().catch(() => ({ enabled: false, publicKey: null })),
        apiClient.getPushStatus().catch(() => ({ enabled: false, subscribedCount: 0 })),
        supported ? getCurrentPushSubscription().catch(() => null) : Promise.resolve(null)
      ]);
      setProfile(me);
      setPushServerEnabled(Boolean(pubKeyRes.enabled && pubKeyRes.publicKey));
      setVapidPublicKey(pubKeyRes.publicKey);
      setPushSubscribedDevices(statusRes.subscribedCount);
      setThisDeviceSubscribed(Boolean(currentSub));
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

  async function handleEnablePush() {
    if (!vapidPublicKey) return;
    setError(null);
    setMessage(null);
    setPushBusy(true);
    try {
      const payload = await subscribeBrowserPush(vapidPublicKey);
      const res = await apiClient.subscribePush(payload);
      setPushSubscribedDevices(res.subscribedCount);
      setThisDeviceSubscribed(true);
      setMessage(
        t(
          "Notificaciones Push discretas activadas en este dispositivo.",
          "Discreet Push notifications enabled on this device."
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("No se pudieron activar las notificaciones", "Could not enable notifications")
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    setError(null);
    setMessage(null);
    setPushBusy(true);
    try {
      const endpoint = await unsubscribeBrowserPush();
      const res = await apiClient.unsubscribePush(endpoint ?? undefined);
      setPushSubscribedDevices(res.subscribedCount);
      setThisDeviceSubscribed(false);
      setMessage(
        t(
          "Notificaciones Push desactivadas en este dispositivo.",
          "Push notifications disabled on this device."
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("No se pudo desactivar la suscripción", "Could not unsubscribe")
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setError(null);
    setMessage(null);
    setPushBusy(true);
    try {
      const res = await apiClient.sendTestPush();
      if (res.mode === "unconfigured") {
        setError(
          t(
            "El servidor aún no tiene llaves VAPID configuradas.",
            "Server does not have VAPID keys configured yet."
          )
        );
      } else {
        setMessage(
          t(
            `Notificación de prueba enviada (${res.sent} dispositivo(s)).`,
            `Test notification sent (${res.sent} device(s)).`
          )
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Error enviando notificación de prueba", "Error sending test notification")
      );
    } finally {
      setPushBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-5 px-4 pb-24 pt-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-white">
              {t("Ajustes y Camuflaje Opcional", "Settings & Optional Camouflage")}
            </h1>
            <p className="text-xs text-slate-400">
              {t(
                "El camuflaje viene apagado por defecto. Actívalo aquí solo si necesitas ocultar la app en este dispositivo.",
                "Camouflage is off by default. Enable it here only if you need to disguise the app on this device."
              )}
            </p>
          </div>
          <LanguageToggle variant="dark" />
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
            <MailCheck className="h-4 w-4 text-teal-400" />{" "}
            {t("Cuenta de Google y Recuperación de DID", "Google Account & DID Recovery")}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t(
              "Asocia opcionalmente tu correo de Google para recuperar tu did:t3n en otro teléfono. Solo guardamos un hash SHA-256 (cero correo en claro).",
              "Optionally link your Google email to recover your did:t3n on another phone. We only store a SHA-256 hash (zero plaintext email)."
            )}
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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Bell className="h-4 w-4 text-teal-400" />
              {t(
                "Notificaciones Push Discretas (PWA)",
                "Discreet Push Notifications (PWA)"
              )}
            </div>
            {!pushServerEnabled ? (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                {t("VAPID pendiente en servidor", "VAPID pending on server")}
              </span>
            ) : thisDeviceSubscribed ? (
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                {t("Activo", "Active")}
              </span>
            ) : null}
          </div>

          <p className="text-[11px] leading-relaxed text-slate-400">
            {t(
              "Recibe avisos discretos cuando lleguen alertas vecinales, check-ins familiares o reportes confidenciales en tus Espacios (sin exponer detalles sensibles en la pantalla bloqueada).",
              "Receive discreet alerts for neighbor incidents, family check-ins, or confidential reports in your Spaces (without exposing sensitive details on lock screens)."
            )}
          </p>

          {!pushSupported ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px] text-slate-300">
              {t(
                "Tu navegador no expone Push API aquí. En iPhone/iPad (iOS 16.4+), primero instala la app con «Agregar a pantalla de inicio» y ábrela desde ese ícono.",
                "Your browser does not expose Push API here. On iOS 16.4+, first tap Share → Add to Home Screen and open Cifrate from that icon."
              )}
            </div>
          ) : !pushServerEnabled ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-[11px] text-amber-200">
              {t(
                "Configura VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en el servidor (Render) para activar el envío en vivo.",
                "Configure VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on your API server (Render) to activate live delivery."
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>
                  {t(
                    "Dispositivos vinculados a tu DID:",
                    "Devices linked to your DID:"
                  )}
                </span>
                <span className="font-mono font-bold text-teal-300">
                  {pushSubscribedDevices}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {thisDeviceSubscribed ? (
                  <>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleTestPush()}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {t("Probar notificación", "Send test push")}
                    </button>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleDisablePush()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-50"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      {t("Desactivar", "Disable")}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={() => void handleEnablePush()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    {t(
                      "Activar notificaciones push",
                      "Enable Push Notifications"
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Fingerprint className="h-4 w-4 text-sky-400" />{" "}
            {t("Tu Identidad Soberana", "Your Sovereign Identity")}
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
            <p className="text-xs text-slate-400">
              {t("Cargando perfil...", "Loading profile...")}
            </p>
          )}
        </section>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/vault/impact"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-semibold text-sky-300 hover:bg-slate-800"
          >
            <BarChart3 className="h-4 w-4" /> {t("Métricas T3", "T3 Metrics")}
          </Link>
          <button
            type="button"
            onClick={handleLockAndPreview}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 py-3 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
          >
            <LogOut className="h-4 w-4" /> {t("Bloquear y Ver Inicio", "Lock & Preview Home")}
          </button>
        </div>
      </main>

      <VaultNav />
    </div>
  );
}
