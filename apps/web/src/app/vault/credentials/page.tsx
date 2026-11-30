"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Fingerprint,
  QrCode,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import type {
  MyCredentialsResponse,
  SpaceType,
  VerifiableCredentialDto
} from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QrCodeBox } from "@/components/QrCodeBox";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { clearEphemeralSession } from "@/lib/session";

const SPACE_TYPE_STYLE: Record<
  SpaceType,
  { es: string; en: string; badgeClass: string }
> = {
  PROTECTION: {
    es: "Protección",
    en: "Protection",
    badgeClass: "border-rose-500/30 bg-rose-500/15 text-rose-300"
  },
  FAMILY: {
    es: "Familia / Amigos",
    en: "Family / Friends",
    badgeClass: "border-amber-500/30 bg-amber-500/15 text-amber-300"
  },
  NEIGHBORS: {
    es: "Vecinos / Comunidad",
    en: "Neighbors / Community",
    badgeClass: "border-sky-500/30 bg-sky-500/15 text-sky-300"
  },
  CLUB_DAO: {
    es: "Club / DAO",
    en: "Club / DAO",
    badgeClass: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
  },
  ENTERPRISE: {
    es: "Empresas / Cumplimiento",
    en: "Enterprise / Compliance",
    badgeClass: "border-indigo-500/30 bg-indigo-500/15 text-indigo-300"
  }
};

export default function CredentialsWalletPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [wallet, setWallet] = useState<MyCredentialsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openQrId, setOpenQrId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("https://cifrate-nu.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getMyCredentials();
      setWallet(res);
    } catch (err) {
      clearEphemeralSession();
      setError(err instanceof Error ? err.message : t("Sesión expirada", "Session expired"));
      router.replace("/");
    } finally {
      setLoading(false);
    }
  }, [router, t]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard no disponible
    }
  }

  function buildVerifyPath(vc: VerifiableCredentialDto): string | null {
    if (vc.vcReceiptId) {
      return `/verify?tab=credential&vc=${encodeURIComponent(vc.vcReceiptId)}`;
    }
    if (vc.issuerSpaceDidT3n) {
      return `/verify?tab=credential&spaceDid=${encodeURIComponent(vc.issuerSpaceDidT3n)}`;
    }
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-24 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link
              href="/vault"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-teal-500/50 hover:text-white"
              aria-label={t("Volver al Vault", "Back to Vault")}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-white">
                {t("Wallet de Credenciales (VCs)", "Verifiable Credential Wallet")}
              </h1>
              <p className="text-xs text-slate-400">
                {t(
                  "Tu identidad soberana DID y credenciales emitidas por tus Espacios",
                  "Your sovereign DID identity and credentials issued by your Spaces"
                )}
              </p>
            </div>
          </div>
          <LanguageToggle variant="dark" />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
            {t("Cargando wallet criptográfica...", "Loading cryptographic wallet...")}
          </div>
        ) : wallet ? (
          <>
            <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-xl bg-teal-500/15 p-2.5 text-teal-300">
                    <Fingerprint className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-teal-300">
                      Terminal 3 T3N · did:t3n
                    </span>
                    <h2 className="text-sm font-bold text-white">
                      {wallet.holderAlias}
                    </h2>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/40 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-200">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {wallet.credentials.length}{" "}
                  {wallet.credentials.length === 1
                    ? t("credencial", "credential")
                    : t("credenciales", "credentials")}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2">
                <span className="truncate font-mono text-[11px] text-slate-200">
                  {wallet.holderDidT3n}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy("holderDid", wallet.holderDidT3n)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-teal-500/60"
                >
                  {copiedKey === "holderDid" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      {t("Copiado", "Copied")}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {t("Copiar DID", "Copy DID")}
                    </>
                  )}
                </button>
              </div>
            </section>

            {wallet.credentials.length === 0 ? (
              <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
                <p className="text-sm font-semibold text-white">
                  {t(
                    "Aún no tienes credenciales en tu wallet",
                    "You do not have credentials in your wallet yet"
                  )}
                </p>
                <p className="text-xs text-slate-400">
                  {t(
                    "Crea un Espacio o únete mediante invitación QR para recibir tu primera Verifiable Credential.",
                    "Create a Space or join via QR invite to receive your first Verifiable Credential."
                  )}
                </p>
                <Link
                  href="/vault/spaces"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
                >
                  {t("Ir a Espacios Cifrate", "Go to Cifrate Spaces")}
                </Link>
              </section>
            ) : (
              <section className="space-y-3">
                {wallet.credentials.map((vc) => {
                  const meta = SPACE_TYPE_STYLE[vc.issuerSpaceType];
                  const isVerified = vc.status === "VERIFIED";
                  const verifyPath = buildVerifyPath(vc);
                  const verifyUrl = verifyPath ? `${origin}${verifyPath}` : null;
                  const qrOpen = openQrId === vc.id;
                  const downloadSlug = vc.vcRoleLabel
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]+/g, "-");

                  return (
                    <article
                      key={vc.id}
                      className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeClass}`}
                            >
                              {locale === "en" ? meta.en : meta.es}
                            </span>
                            <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                              {vc.role}
                            </span>
                          </div>
                          <h3 className="font-mono text-sm font-bold text-white">
                            {vc.vcRoleLabel}
                          </h3>
                        </div>

                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            VERIFIED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-300">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {vc.status}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/70 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            {t("Espacio emisor:", "Issuer space:")}
                          </span>
                          <Link
                            href={`/vault/spaces?id=${encodeURIComponent(vc.issuerSpaceId)}`}
                            className="font-semibold text-teal-300 hover:underline"
                          >
                            {vc.issuerSpaceName}
                          </Link>
                        </div>

                        {vc.issuerSpaceDidT3n && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0 text-slate-400">
                              Space DID:
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(
                                  `space-${vc.id}`,
                                  vc.issuerSpaceDidT3n ?? ""
                                )
                              }
                              className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-slate-200 hover:text-teal-300"
                              title={vc.issuerSpaceDidT3n}
                            >
                              <span className="truncate">
                                {vc.issuerSpaceDidT3n}
                              </span>
                              {copiedKey === `space-${vc.id}` ? (
                                <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3 shrink-0 text-slate-400" />
                              )}
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="shrink-0 text-slate-400">
                            VC Receipt ID:
                          </span>
                          {vc.vcReceiptId ? (
                            <span className="truncate font-mono text-[11px] text-slate-200">
                              {vc.vcReceiptId}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {t(
                                "Credencial de fundación (Space DID)",
                                "Genesis credential (Space DID)"
                              )}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            {t("Emitida:", "Issued:")}
                          </span>
                          <span className="text-[11px] text-slate-300">
                            {new Date(vc.issuedAt).toLocaleString(
                              locale === "en" ? "en-US" : "es-CL"
                            )}
                          </span>
                        </div>
                      </div>

                      {verifyPath && verifyUrl && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenQrId((prev) =>
                                prev === vc.id ? null : vc.id
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            {qrOpen
                              ? t("Ocultar QR", "Hide QR")
                              : t(
                                  "Mostrar QR Verificable",
                                  "Show Verifiable QR"
                                )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(`link-${vc.id}`, verifyUrl)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-teal-500/60"
                          >
                            {copiedKey === `link-${vc.id}` ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                                {t("Link copiado", "Link copied")}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                {t("Copiar link", "Copy link")}
                              </>
                            )}
                          </button>

                          <Link
                            href={verifyPath}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-teal-300 transition hover:border-teal-500/60"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {t("Verificar en /verify", "Verify on /verify")}
                          </Link>
                        </div>
                      )}

                      {qrOpen && verifyUrl && (
                        <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 p-4">
                          <QrCodeBox
                            value={verifyUrl}
                            label={vc.vcRoleLabel}
                            downloadName={`cifrate-vc-${downloadSlug}.png`}
                          />
                          <p className="max-w-xs text-center text-[11px] text-slate-400">
                            {t(
                              "Escanea este QR para validar en vivo en Terminal 3 sin revelar tu identidad completa.",
                              "Scan this QR to validate live on Terminal 3 without exposing your full identity."
                            )}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            )}
          </>
        ) : null}
      </main>

      <VaultNav />
    </div>
  );
}
