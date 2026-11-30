"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, CheckCircle2, KeyRound, ShieldCheck, Users } from "lucide-react";
import type {
  JoinSpacePreviewResponse,
  JoinSpaceResponse,
  SpaceType
} from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { getSessionToken, saveSession } from "@/lib/session";

function JoinSpaceContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const code = searchParams.get("code") ?? "";

  const spaceTypeLabels: Record<SpaceType, string> = {
    PROTECTION: t("Protección Personal", "Personal Protection"),
    FAMILY: t("Familia y Amigos", "Family & Friends"),
    NEIGHBORS: t("Comunidad / Vecinos", "Neighbors / Community"),
    CLUB_DAO: t("Club Deportivo / DAO", "Sports Club / DAO"),
    ENTERPRISE: t("Empresas / Cumplimiento", "Enterprise / Compliance")
  };

  const [preview, setPreview] = useState<JoinSpacePreviewResponse | null>(null);
  const [memberAlias, setMemberAlias] = useState("");
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [createAccount, setCreateAccount] = useState(false);
  const [normalPin, setNormalPin] = useState("");
  const [duressPin, setDuressPin] = useState("");
  const [joined, setJoined] = useState<JoinSpaceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setHasActiveSession(Boolean(getSessionToken()));
    if (!code) {
      setError("Falta el código de invitación en el enlace o QR.");
      setLoading(false);
      return;
    }

    apiClient
      .previewSpaceJoin(code)
      .then((data) => {
        setPreview(data);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Invitación inválida o expirada"
        );
      })
      .finally(() => setLoading(false));
  }, [code]);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!hasActiveSession && createAccount) {
      if (!/^\d{4,6}$/.test(normalPin)) {
        setError(
          t(
            "El PIN normal debe tener entre 4 y 6 dígitos numéricos.",
            "Normal PIN must be 4 to 6 digits."
          )
        );
        return;
      }
      if (duressPin && (!/^\d{4,6}$/.test(duressPin) || duressPin === normalPin)) {
        setError(
          t(
            "El PIN de coacción debe tener 4–6 dígitos y ser distinto al PIN normal.",
            "Duress PIN must be 4–6 digits and different from your normal PIN."
          )
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiClient.joinSpace({
        code,
        memberAlias: memberAlias.trim() || undefined,
        ...(hasActiveSession || !createAccount
          ? {}
          : {
              createAccount: true,
              normalPin,
              duressPin: duressPin.trim() || undefined
            })
      });
      if (res.sessionToken) {
        saveSession(res.memberDidT3n, res.sessionToken);
        setHasActiveSession(true);
      }
      setJoined(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo unir al espacio"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-teal-400">
            <Users className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              {t("Cifrate · Ecosistema (T3 Verify)", "Cifrate · Ecosystem (T3 Verify)")}
            </span>
          </div>
          <LanguageToggle variant="dark" />
        </div>

        {loading && (
          <p className="text-sm text-slate-400">
            {t("Validando código de espacio...", "Validating space code...")}
          </p>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {!loading && !error && preview && !joined && (
          <form onSubmit={(e) => void handleJoin(e)} className="space-y-4">
            <div className="space-y-1">
              <span className="inline-block rounded-full border border-teal-500/40 bg-teal-950/50 px-2.5 py-0.5 text-[10px] font-bold text-teal-300">
                {spaceTypeLabels[preview.spaceType]}
              </span>
              <h1 className="text-lg font-bold text-white">
                {preview.spaceName}
              </h1>
              {preview.description && (
                <p className="text-xs text-slate-400">{preview.description}</p>
              )}
            </div>

            <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
              <p>
                {t("Invita:", "Invited by:")}{" "}
                <strong className="text-white">{preview.ownerAlias}</strong>
              </p>
              {preview.spaceDidT3n && (
                <p className="truncate font-mono text-[10px] text-sky-300">
                  {t("DID Emisor:", "Issuer DID:")} {preview.spaceDidT3n}
                </p>
              )}
              <p>
                {t("Credencial a emitir:", "Credential to issue:")}{" "}
                <code className="text-teal-300">{preview.vcRoleLabel}</code>
              </p>
              <p>
                {t("Cupos disponibles en este enlace:", "Remaining spots on this link:")}{" "}
                <strong className="text-sky-300">{preview.remainingUses}</strong>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                {hasActiveSession
                  ? t(
                      "Tu alias en este espacio (opcional, usará tu did:t3n activo)",
                      "Your alias in this space (optional, uses your active did:t3n)"
                    )
                  : t(
                      "Tu alias o nombre en el espacio",
                      "Your alias or name in this space"
                    )}
              </label>
              <input
                type="text"
                required={!hasActiveSession}
                minLength={2}
                maxLength={40}
                value={memberAlias}
                onChange={(e) => setMemberAlias(e.target.value)}
                placeholder={t("Ej. Dani, Socio #14, Casa 8", "e.g. Alex, Member #14")}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500"
              />
            </div>

            {!hasActiveSession && (
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={createAccount}
                    onChange={(e) => setCreateAccount(e.target.checked)}
                    className="mt-0.5 accent-teal-500"
                  />
                  <span>
                    <strong className="flex items-center gap-1 text-white">
                      <KeyRound className="h-3.5 w-3.5 text-teal-400" />
                      {t(
                        "Crear cuenta Cifrate con PIN en este paso (opcional)",
                        "Create Cifrate PIN account in this step (optional)"
                      )}
                    </strong>
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      {t(
                        "Te permite entrar directo al Espacio, publicar y guardar tu Wallet VC con QR.",
                        "Lets you enter the Space directly, post, and keep your QR Credential Wallet."
                      )}
                    </span>
                  </span>
                </label>

                {createAccount && (
                  <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        {t("PIN normal (4–6 dígitos)", "Normal PIN (4–6 digits)")}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4,6}"
                        maxLength={6}
                        required={createAccount}
                        value={normalPin}
                        onChange={(e) =>
                          setNormalPin(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="••••"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        {t(
                          "PIN coacción (opcional)",
                          "Duress PIN (optional)"
                        )}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={duressPin}
                        onChange={(e) =>
                          setDuressPin(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="••••"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
            >
              {submitting
                ? t("Emitiendo credencial T3...", "Issuing T3 credential...")
                : hasActiveSession
                  ? t("Unirme con mi did:t3n actual", "Join with my active did:t3n")
                  : createAccount
                    ? t("Crear cuenta Cifrate y Unirme", "Create Account & Join")
                    : t("Crear mi did:t3n y Unirme", "Create my did:t3n & Join")}
            </button>
          </form>
        )}

        {joined && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-base font-bold">
                {t(
                  `¡Membresía Verificada en ${joined.spaceName}!`,
                  `Verified Membership in ${joined.spaceName}!`
                )}
              </h2>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {t("Rol Verificable:", "Verifiable Role:")}
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  {joined.vcRoleLabel}
                </span>
              </div>
              <div>
                <span className="text-slate-400">
                  {t("Tu did:t3n:", "Your did:t3n:")}
                </span>
                <p className="break-all font-mono text-teal-300">
                  {joined.memberDidT3n}
                </p>
              </div>
              {joined.spaceDidT3n && (
                <div>
                  <span className="text-slate-400">
                    {t("DID Soberano del Espacio (Emisor):", "Space Sovereign DID (Issuer):")}
                  </span>
                  <p className="break-all font-mono text-[11px] text-slate-300">
                    {joined.spaceDidT3n}
                  </p>
                </div>
              )}
              <div>
                <span className="text-slate-400">
                  {t("Recibo T3 Verify (VC):", "T3 Verify Receipt (VC):")}
                </span>
                <p className="break-all font-mono text-sky-300">
                  {joined.vcReceiptId}
                </p>
              </div>
            </div>

            {hasActiveSession || joined.accountCreated ? (
              <div className="space-y-2">
                <Link
                  href={`/vault/spaces?id=${encodeURIComponent(joined.spaceId)}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  <ShieldCheck className="h-4 w-4" />{" "}
                  {t("Abrir Espacio en Cifrate", "Open Space in Cifrate")}
                </Link>
                <Link
                  href="/vault/credentials"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-slate-950 py-2.5 text-xs font-semibold text-teal-300 hover:bg-slate-800"
                >
                  <BadgeCheck className="h-4 w-4" />{" "}
                  {t("Ver mi Wallet de Credenciales", "View my Credential Wallet")}
                </Link>
              </div>
            ) : (
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                {t("Ir a Cifrate", "Go to Cifrate")}
              </Link>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Cargando invitación...
        </div>
      }
    >
      <JoinSpaceContent />
    </Suspense>
  );
}
