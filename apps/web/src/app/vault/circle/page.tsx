"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  MessageCircle,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  UserPlus,
  X
} from "lucide-react";
import type {
  InviteContactResponse,
  TrustedContactDto,
  WhatsAppDeliveryMode
} from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";

function normalizePhoneForWaMe(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) {
    digits = `56${digits}`;
  } else if (digits.length === 10 && digits.startsWith("09")) {
    digits = `56${digits.slice(1)}`;
  }
  return digits;
}

export default function CirclePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [contacts, setContacts] = useState<TrustedContactDto[]>([]);
  const [whatsappMode, setWhatsappMode] =
    useState<WhatsAppDeliveryMode>("fallback");
  const [aliasLabel, setAliasLabel] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [latestInvite, setLatestInvite] =
    useState<InviteContactResponse | null>(null);
  const [latestInviteWaDigits, setLatestInviteWaDigits] = useState("");
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null);
  const [editingPhoneValue, setEditingPhoneValue] = useState("");
  const [savingPhoneId, setSavingPhoneId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCircle = useCallback(async () => {
    try {
      const data = await apiClient.listCircle();
      setContacts(data.contacts);
      if (data.whatsappMode) {
        setWhatsappMode(data.whatsappMode);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando círculo";
      if (
        msg.toLowerCase().includes("sesión") ||
        msg.toLowerCase().includes("autentic")
      ) {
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
      const trimmedPhone = guardianPhone.trim();
      const created = await apiClient.inviteContact({
        aliasLabel: aliasLabel.trim(),
        guardianPhone: trimmedPhone || undefined
      });
      setLatestInvite(created);
      setLatestInviteWaDigits(
        trimmedPhone ? normalizePhoneForWaMe(trimmedPhone) : ""
      );
      setAliasLabel("");
      setGuardianPhone("");
      await loadCircle();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error generando invitación"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveContactPhone(contactId: string, newPhone: string | null) {
    setError(null);
    setSavingPhoneId(contactId);
    try {
      await apiClient.updateContactPhone(contactId, {
        guardianPhone: newPhone
      });
      setEditingPhoneId(null);
      setEditingPhoneValue("");
      await loadCircle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el número de WhatsApp"
      );
    } finally {
      setSavingPhoneId(null);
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

  function getInviteFullUrl(invite: InviteContactResponse): string {
    if (typeof window === "undefined") return invite.invitePath;
    return `${window.location.origin}${invite.invitePath}`;
  }

  function buildWhatsAppInviteHref(invite: InviteContactResponse): string {
    const fullUrl = getInviteFullUrl(invite);
    const message = `Hola ${invite.aliasLabel}, te comparto un enlace personal para quedar como mi contacto de confianza en Cifrate (toma 10 segundos y no pide contraseña): ${fullUrl}`;
    const base = latestInviteWaDigits
      ? `https://wa.me/${latestInviteWaDigits}`
      : "https://wa.me/";
    return `${base}?text=${encodeURIComponent(message)}`;
  }

  async function copyInviteUrl() {
    if (!latestInvite || typeof window === "undefined") return;
    await navigator.clipboard.writeText(getInviteFullUrl(latestInvite));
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
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-white">
              {t("Círculo de Confianza", "Trusted Circle")}
            </h1>
            <p className="text-xs text-slate-400">
              {t(
                "Invita 3 a 5 guardianas (cada una crea su did:t3n + VC)",
                "Invite 3 to 5 guardians (each creates a did:t3n + VC)"
              )}
            </p>
          </div>
          <LanguageToggle variant="dark" />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
            {t("Alertas automáticas WhatsApp:", "Automatic WhatsApp alerts:")}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-semibold ${
              whatsappMode === "cloud"
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-sky-500/20 text-sky-300"
            }`}
          >
            {whatsappMode === "cloud"
              ? t("Cloud API activa", "Cloud API active")
              : t("Modo fallback verificable", "Verifiable fallback mode")}
          </span>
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
            {t("Nueva invitación única (válida 24 hrs)", "New one-time invite (valid 24 hrs)")}
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={40}
            value={aliasLabel}
            onChange={(e) => setAliasLabel(e.target.value)}
            placeholder={t("Alias guardiana (ej. Hermana, Vale, Mamá)", "Guardian alias (e.g. Sister, Alex, Mom)")}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-teal-500"
          />

          <div className="space-y-1">
            <input
              type="tel"
              maxLength={30}
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder={t("WhatsApp opcional (ej. +56 9 1234 5678)", "Optional WhatsApp (e.g. +1 555 123 4567)")}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <p className="flex items-center gap-1 text-[10px] text-slate-400">
              <ShieldCheck className="h-3 w-3 shrink-0 text-teal-400" />
              {t(
                "El teléfono se cifra con AES-256-GCM en servidor (Zero-Plaintext) para alertas silenciosas.",
                "Phone numbers are encrypted with AES-256-GCM server-side (Zero-Plaintext) for silent alerts."
              )}
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || contacts.length >= 5}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {loading
              ? t("Generando invitación...", "Generating invite...")
              : t("Crear invitación única", "Create one-time invite")}
          </button>
        </form>

        {latestInvite && (
          <div className="space-y-2.5 rounded-2xl border border-teal-500/40 bg-teal-950/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-teal-200">
                Enlace único para {latestInvite.aliasLabel}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLatestInvite(null);
                  setLatestInviteWaDigits("");
                }}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Cerrar enlace generado"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="break-all rounded-lg bg-slate-950 p-2 font-mono text-[11px] text-slate-300">
              {getInviteFullUrl(latestInvite)}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={buildWhatsAppInviteHref(latestInvite)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Enviar por WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void copyInviteUrl()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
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
            contacts.map((contact) => {
              const isEditing = editingPhoneId === contact.id;
              return (
                <div
                  key={contact.id}
                  className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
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
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            contact.hasWhatsapp
                              ? "bg-emerald-950 text-emerald-300 border border-emerald-500/30"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          <Phone className="h-2.5 w-2.5" />
                          {contact.phoneMasked ?? "Sin WhatsApp"}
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

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingPhoneId(null);
                            setEditingPhoneValue("");
                          } else {
                            setEditingPhoneId(contact.id);
                            setEditingPhoneValue("");
                          }
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-300"
                        aria-label={`Configurar WhatsApp de ${contact.aliasLabel}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRevoke(contact.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-300"
                        aria-label={`Revocar a ${contact.aliasLabel}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5">
                      <input
                        type="tel"
                        maxLength={30}
                        value={editingPhoneValue}
                        onChange={(e) => setEditingPhoneValue(e.target.value)}
                        placeholder="+56 9 1234 5678"
                        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        disabled={
                          savingPhoneId === contact.id ||
                          !editingPhoneValue.trim()
                        }
                        onClick={() =>
                          void handleSaveContactPhone(
                            contact.id,
                            editingPhoneValue.trim()
                          )
                        }
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        Guardar
                      </button>
                      {contact.hasWhatsapp && (
                        <button
                          type="button"
                          disabled={savingPhoneId === contact.id}
                          onClick={() =>
                            void handleSaveContactPhone(contact.id, null)
                          }
                          className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>

      <VaultNav />
    </div>
  );
}
