"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { AcceptInviteResponse, InvitePreviewResponse } from "@cifrate/shared";
import { apiClient } from "@/lib/api-client";

function InviteAcceptContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [preview, setPreview] = useState<InvitePreviewResponse | null>(null);
  const [guardianAlias, setGuardianAlias] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [accepted, setAccepted] = useState<AcceptInviteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Falta el token de invitación en el enlace.");
      setLoading(false);
      return;
    }

    apiClient
      .previewInvite(token)
      .then((data) => {
        setPreview(data);
        setGuardianAlias(data.aliasLabel);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Invitación inválida");
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.acceptInvite({
        token,
        guardianAlias: guardianAlias.trim() || undefined,
        guardianPhone: guardianPhone.trim() || undefined
      });
      setAccepted(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo aceptar la invitación");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2 text-teal-400">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Cifrate · Círculo de Confianza (T3 Verify)
          </span>
        </div>

        {loading && (
          <p className="text-sm text-slate-400">Validando enlace seguro...</p>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {!loading && !error && preview && !accepted && (
          <form onSubmit={handleAccept} className="space-y-4">
            <h1 className="text-lg font-semibold text-white">
              {preview.ownerAlias} te invitó como Guardiana
            </h1>
            <p className="text-xs leading-relaxed text-slate-300">
              Al aceptar, se creará tu propia identidad soberana{" "}
              <code className="text-teal-300">did:t3n</code> y recibirás una
              Credencial Verificable de contacto autorizado sin almacenar
              contraseñas.
            </p>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Tu alias en el círculo
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={guardianAlias}
                onChange={(e) => setGuardianAlias(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Tu WhatsApp para alertas silenciosas (opcional)
              </label>
              <input
                type="tel"
                maxLength={30}
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="+56 9 1234 5678"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Se guarda cifrado (AES-256-GCM) solo para notificarte ante una
                alerta real o de coacción.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
            >
              {submitting
                ? "Generando did:t3n y credencial..."
                : "Aceptar y Crear mi did:t3n"}
            </button>
          </form>
        )}

        {accepted && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-base font-semibold">
                ¡Credencial de Guardiana Emitida!
              </h2>
            </div>
            <p className="text-xs text-slate-300">
              Ya formas parte del Círculo de Confianza de{" "}
              <strong>{accepted.ownerAlias}</strong>.
            </p>
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
              <div>
                <span className="text-slate-400">Tu did:t3n:</span>
                <p className="break-all font-mono text-teal-300">
                  {accepted.contactDidT3n}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Recibo T3 Verify (VC):</span>
                <p className="break-all font-mono text-sky-300">
                  {accepted.vcReceiptId}
                </p>
              </div>
              {accepted.phoneMasked && (
                <div>
                  <span className="text-slate-400">WhatsApp vinculado (cifrado):</span>
                  <p className="font-mono text-emerald-300">
                    {accepted.phoneMasked}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Cargando invitación...
        </div>
      }
    >
      <InviteAcceptContent />
    </Suspense>
  );
}
