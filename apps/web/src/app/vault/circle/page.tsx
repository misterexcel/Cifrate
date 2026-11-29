"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Trash2, UserPlus } from "lucide-react";
import type { InviteContactResponse, TrustedContactDto } from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";

export default function CirclePage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<TrustedContactDto[]>([]);
  const [aliasLabel, setAliasLabel] = useState("");
  const [latestInvite, setLatestInvite] =
    useState<InviteContactResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCircle = useCallback(async () => {
    try {
      const data = await apiClient.listCircle();
      setContacts(data.contacts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando círculo";
      if (msg.toLowerCase().includes("sesión") || msg.toLowerCase().includes("autentic")) {
        router.replace("/");
        return;
      }
      setError(msg);
    }
  }, [router]);

  useEffect(() => {
    void loadCircle();
  }, [loadCircle]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const created = await apiClient.inviteContact({
        aliasLabel: aliasLabel.trim()
      });
      setLatestInvite(created);
      setAliasLabel("");
      await loadCircle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error generando invitación");
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke(contactId: string) {
    setError(null);
    try {
      await apiClient.revokeContact(contactId);
      await loadCircle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo revocar");
    }
  }

  async function copyInviteUrl() {
    if (!latestInvite || typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${latestInvite.invitePath}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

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
          <div>
            <h1 className="text-base font-bold text-white">
              Círculo de Confianza
            </h1>
            <p className="text-xs text-slate-400">
              Invita 3 a 5 guardianas (cada una crea su did:t3n + VC)
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form
          onSubmit={handleInvite}
          className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
        >
          <label className="block text-xs font-medium text-slate-300">
            Nueva invitación única (válida 24 hrs)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={aliasLabel}
              onChange={(e) => setAliasLabel(e.target.value)}
              placeholder="Ej. Hermana, Vale, Mamá"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={loading || contacts.length >= 5}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              Invitar
            </button>
          </div>
        </form>

        {latestInvite && (
          <div className="space-y-2 rounded-2xl border border-teal-500/40 bg-teal-950/30 p-4">
            <p className="text-xs font-semibold text-teal-200">
              Enlace único para {latestInvite.aliasLabel}
            </p>
            <p className="break-all rounded-lg bg-slate-950 p-2 font-mono text-[11px] text-slate-300">
              {typeof window !== "undefined"
                ? `${window.location.origin}${latestInvite.invitePath}`
                : latestInvite.invitePath}
            </p>
            <button
              type="button"
              onClick={copyInviteUrl}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copiar enlace
                </>
              )}
            </button>
          </div>
        )}

        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Contactos Activos ({contacts.length}/5)
          </h2>

          {contacts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-500">
              Aún no agregas guardianas a tu círculo.
            </div>
          ) : (
            contacts.map((contact) => (
              <div
                key={contact.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {contact.aliasLabel}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        contact.status === "VERIFIED"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {contact.status === "VERIFIED"
                        ? "VERIFICADA VC"
                        : "PENDIENTE"}
                    </span>
                  </div>
                  {contact.contactDidT3n && (
                    <p className="truncate font-mono text-[11px] text-sky-300">
                      {contact.contactDidT3n}
                    </p>
                  )}
                  {contact.vcReceiptId && (
                    <p className="truncate font-mono text-[11px] text-slate-400">
                      VC: {contact.vcReceiptId}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleRevoke(contact.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-300"
                  aria-label={`Revocar a ${contact.aliasLabel}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </section>
      </main>

      <VaultNav />
    </div>
  );
}
