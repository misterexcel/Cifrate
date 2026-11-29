"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MailCheck, ShieldAlert, X } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { getSavedDid, saveSession } from "@/lib/session";
import { GoogleSignInButton } from "./GoogleSignInButton";

interface PinPadModalProps {
  open: boolean;
  onClose: () => void;
}

export function PinPadModal({ open, onClose }: PinPadModalProps) {
  const router = useRouter();
  const existingDid = getSavedDid();

  const [tab, setTab] = useState<"unlock" | "register">(
    existingDid ? "unlock" : "register"
  );
  const [didInput, setDidInput] = useState(existingDid ?? "");
  const [pin, setPin] = useState("");
  const [aliasPublic, setAliasPublic] = useState("");
  const [normalPin, setNormalPin] = useState("");
  const [duressPin, setDuressPin] = useState("");
  const [pendingGoogle, setPendingGoogle] = useState<{
    idToken: string;
    emailMasked: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await apiClient.unlock({
        didT3n: didInput.trim(),
        pin
      });

      if (result.mode === "decoy") {
        // PIN de coacción: cerrar silenciosamente manteniendo la pantalla neutra
        setPin("");
        onClose();
        return;
      }

      if (result.sessionToken) {
        saveSession(didInput.trim(), result.sessionToken);
        setPin("");
        onClose();
        router.push("/vault");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo verificar");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (pendingGoogle) {
        const res = await apiClient.googleAuth({
          idToken: pendingGoogle.idToken,
          aliasPublic: aliasPublic.trim() || "Usuaria",
          normalPin,
          duressPin
        });
        if (res.status === "authenticated") {
          saveSession(res.didT3n, res.sessionToken);
          setDidInput(res.didT3n);
          setPendingGoogle(null);
          setNormalPin("");
          setDuressPin("");
          onClose();
          router.push("/vault");
          return;
        }
      } else {
        const res = await apiClient.registerDid({
          aliasPublic: aliasPublic.trim() || "Usuaria",
          normalPin,
          duressPin
        });
        saveSession(res.didT3n, res.sessionToken);
        setDidInput(res.didT3n);
        setNormalPin("");
        setDuressPin("");
        onClose();
        router.push("/vault");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error creando identidad DID"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.googleAuth({ idToken });
      if (res.status === "authenticated") {
        saveSession(res.didT3n, res.sessionToken);
        setDidInput(res.didT3n);
        setPendingGoogle(null);
        onClose();
        router.push("/vault");
        return;
      }

      // Usuario nuevo con Google: pedir PIN Normal + PIN de Coacción
      setPendingGoogle({ idToken, emailMasked: res.emailMasked });
      if (!aliasPublic.trim()) {
        setAliasPublic(res.suggestedAlias);
      }
      setTab("register");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error autenticando con Google"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-teal-400" />
            <h3 className="text-sm font-semibold">Acceso Privado</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 space-y-2.5">
          <GoogleSignInButton onCredential={handleGoogleCredential} />
          <div className="flex items-center gap-2 text-[10px] tracking-wider text-slate-500 uppercase">
            <span className="h-px flex-1 bg-slate-800" />
            <span>o acceso soberano sin correo</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-800 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPendingGoogle(null);
              setTab("unlock");
            }}
            className={`rounded-lg py-2 transition ${
              tab === "unlock"
                ? "bg-slate-700 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Ingresar con PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setTab("register");
            }}
            className={`rounded-lg py-2 transition ${
              tab === "register"
                ? "bg-slate-700 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Crear DID Soberano
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {pendingGoogle && tab === "register" && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-teal-500/40 bg-teal-950/30 px-3 py-2 text-[11px] text-teal-200">
            <span className="inline-flex items-center gap-1.5">
              <MailCheck className="h-4 w-4 shrink-0 text-teal-400" />
              Google listo ({pendingGoogle.emailMasked}). Define tus PINs para crear tu did:t3n.
            </span>
            <button
              type="button"
              onClick={() => setPendingGoogle(null)}
              className="text-slate-400 hover:text-white"
              aria-label="Cancelar vinculación"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {tab === "unlock" ? (
          <form onSubmit={handleUnlock} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Identificador did:t3n
              </label>
              <input
                type="text"
                required
                value={didInput}
                onChange={(e) => setDidInput(e.target.value)}
                placeholder="did:t3n:..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                PIN (4 a 8 dígitos)
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4,8}"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-center text-lg tracking-[0.4em] text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
            >
              {loading ? "Verificando..." : "Continuar"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Alias (no uses tu nombre legal si no quieres)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={aliasPublic}
                onChange={(e) => setAliasPublic(e.target.value)}
                placeholder="Ej. Cami Santiago"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  PIN Normal
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,8}"
                  required
                  value={normalPin}
                  onChange={(e) => setNormalPin(e.target.value)}
                  placeholder="4-8 dígitos"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center text-sm tracking-widest text-slate-100 outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-amber-300">
                  PIN de Coacción
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,8}"
                  required
                  value={duressPin}
                  onChange={(e) => setDuressPin(e.target.value)}
                  placeholder="Distinto"
                  className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2 text-center text-sm tracking-widest text-slate-100 outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 text-[11px] text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Si te obligan a abrir la app, usa el <strong>PIN de Coacción</strong>: simulará una salida o pantalla normal mientras alerta en silencio.
              </span>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
            >
              {loading
                ? "Creando did:t3n..."
                : pendingGoogle
                  ? "Crear did:t3n y Asociar Google"
                  : "Crear Identidad Soberana"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
