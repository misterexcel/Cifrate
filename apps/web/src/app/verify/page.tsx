"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  FileJson,
  FileUp,
  Search,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import type {
  VerifyCredentialResponse,
  VerifyEvidenceResponse
} from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { computeSha256Hex } from "@/lib/web-crypto";

function formatChileAndUtc(iso?: string | null): string {
  if (!iso) return "No registrado";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return `${d.toLocaleString("es-CL", {
      timeZone: "America/Santiago",
      dateStyle: "medium",
      timeStyle: "medium"
    })} (Chile) · ${d.toISOString()}`;
  } catch {
    return d.toISOString();
  }
}

function VerifyContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") ?? "";
  const initialHash = searchParams.get("hash") ?? "";
  const initialMerkle = searchParams.get("merkle") ?? "";
  const initialVc = searchParams.get("vc") ?? "";
  const initialSpaceDid = searchParams.get("spaceDid") ?? "";

  const [activeTab, setActiveTab] = useState<"evidence" | "credential">(
    initialTab === "credential" || initialVc || initialSpaceDid
      ? "credential"
      : "evidence"
  );

  const [hashInput, setHashInput] = useState(initialHash);
  const [merkleInput, setMerkleInput] = useState(initialMerkle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyEvidenceResponse | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);

  const [vcInput, setVcInput] = useState(initialVc);
  const [spaceDidInput, setSpaceDidInput] = useState(initialSpaceDid);
  const [vcLoading, setVcLoading] = useState(false);
  const [vcError, setVcError] = useState<string | null>(null);
  const [vcResult, setVcResult] = useState<VerifyCredentialResponse | null>(
    null
  );

  const runVerification = useCallback(
    async (hash?: string, merkle?: string, note?: string) => {
      const cleanHash = hash?.trim() ?? "";
      const cleanMerkle = merkle?.trim() ?? "";
      if (!cleanHash && !cleanMerkle) {
        setError("Ingresa un hash SHA-256 o un Merkle Root para verificar.");
        return;
      }

      setLoading(true);
      setError(null);
      setSourceNote(note ?? null);
      try {
        const res = await apiClient.verifyEvidence({
          hash: cleanHash || undefined,
          merkle: cleanMerkle || undefined
        });
        setResult(res);
      } catch (err) {
        setResult(null);
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el verificador TEE"
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialHash || initialMerkle) {
      void runVerification(initialHash, initialMerkle);
    }
  }, [initialHash, initialMerkle, runVerification]);

  const runCredentialVerification = useCallback(
    async (vc?: string, spaceDid?: string) => {
      const cleanVc = vc?.trim() ?? "";
      const cleanSpaceDid = spaceDid?.trim() ?? "";
      if (!cleanVc && !cleanSpaceDid) {
        setVcError(
          t(
            "Ingresa un VC Receipt ID o un Space DID para verificar.",
            "Enter a VC Receipt ID or Space DID to verify."
          )
        );
        return;
      }

      setVcLoading(true);
      setVcError(null);
      try {
        const res = await apiClient.verifyCredential({
          vc: cleanVc || undefined,
          spaceDid: cleanSpaceDid || undefined
        });
        setVcResult(res);
      } catch (err) {
        setVcResult(null);
        setVcError(
          err instanceof Error
            ? err.message
            : t(
                "No se pudo consultar el verificador de credenciales",
                "Could not query the credential verifier"
              )
        );
      } finally {
        setVcLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (initialVc || initialSpaceDid) {
      void runCredentialVerification(initialVc, initialSpaceDid);
    }
  }, [initialVc, initialSpaceDid, runCredentialVerification]);

  async function handleCredentialSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runCredentialVerification(vcInput, spaceDidInput);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runVerification(hashInput, merkleInput);
  }

  async function handleJsonCertUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        ciphertextHashSha256?: string;
        merkleRoot?: string;
      };
      const sha = parsed.ciphertextHashSha256?.trim() ?? "";
      const merkle = parsed.merkleRoot?.trim() ?? "";
      if (!sha && !merkle) {
        setError("El archivo JSON no contiene ciphertextHashSha256 ni merkleRoot.");
        return;
      }
      setHashInput(sha);
      setMerkleInput(merkle);
      await runVerification(
        sha,
        merkle,
        `Extraído desde certificado JSON local (${file.name})`
      );
    } catch {
      setError("No se pudo leer el certificado JSON seleccionado.");
    }
  }

  async function handleLocalEncFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sha = await computeSha256Hex(bytes);
      bytes.fill(0);
      setHashInput(sha);
      setMerkleInput("");
      await runVerification(
        sha,
        undefined,
        `Hash SHA-256 calculado 100% en RAM local para ${file.name} (sin subir el archivo)`
      );
    } catch {
      setError("Error calculando SHA-256 local del archivo.");
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0B1220]">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0B1220]"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Volver a Cifrate", "Back to Cifrate")}
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle variant="light" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t("Verificador Público Zero-Knowledge", "Public Zero-Knowledge Verifier")}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <section className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1220] sm:text-3xl">
            {activeTab === "evidence"
              ? t(
                  "Verificar Sello Forense en Terminal 3 TEE",
                  "Verify Forensic Seal on Terminal 3 TEE"
                )
              : t(
                  "Verificar Credencial VC o Space DID en T3N",
                  "Verify Verifiable Credential or Space DID on T3N"
                )}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {activeTab === "evidence" ? (
              <>
                {t(
                  "Cualquier fiscal, abogada, perito o evaluador puede comprobar si una huella ",
                  "Any prosecutor, attorney, auditor, or judge can verify whether a "
                )}
                <code className="font-mono text-teal-800">SHA-256</code>{" "}
                {t("o ", "or ")}
                <code className="font-mono text-teal-800">Merkle Root</code>{" "}
                {t(
                  "fue sellada por Cifrate sin revelar el contenido del archivo ni la identidad de la usuaria.",
                  "was sealed by Cifrate without exposing file contents or user identity."
                )}
              </>
            ) : (
              t(
                "Comprueba si una Verifiable Credential (VC) o un Space DID de Cifrate sigue activo o fue revocado, sin revelar nombres ni datos privados (Zero-Knowledge).",
                "Check whether a Cifrate Verifiable Credential (VC) or Space DID is active or revoked without exposing names or private data (Zero-Knowledge)."
              )
            )}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("evidence")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
              activeTab === "evidence"
                ? "bg-[#0B1220] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {t("Sello Forense (TEE)", "Forensic Seal (TEE)")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("credential")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
              activeTab === "credential"
                ? "bg-[#0B1220] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BadgeCheck className="h-4 w-4" />
            {t("Credencial VC / Space DID", "VC / Space DID")}
          </button>
        </div>

        {activeTab === "evidence" && (
          <>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(
                  "Hash SHA-256 del paquete cifrado (64 caracteres hex)",
                  "Encrypted package SHA-256 hash (64 hex chars)"
                )}
              </label>
              <input
                type="text"
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                placeholder="Ej. 8a4f9c..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(
                  "Merkle Root (opcional si ingresas SHA-256)",
                  "Merkle Root (optional if SHA-256 is provided)"
                )}
              </label>
              <input
                type="text"
                value={merkleInput}
                onChange={(e) => setMerkleInput(e.target.value)}
                placeholder="Ej. mrk_..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1220] px-4 py-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              {loading
                ? t("Consultando enclave TEE...", "Querying TEE enclave...")
                : t("Comprobar integridad", "Verify Integrity")}
            </button>
          </form>

          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50/40">
              <FileJson className="h-4 w-4 text-teal-700" />
              {t("Cargar Certificado JSON", "Upload JSON Certificate")}
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleJsonCertUpload(e)}
                className="hidden"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50/40">
              <FileUp className="h-4 w-4 text-indigo-700" />
              {t(
                "Verificar archivo .enc local (en RAM)",
                "Verify local .enc file (in RAM)"
              )}
              <input
                type="file"
                onChange={(e) => void handleLocalEncFile(e)}
                className="hidden"
              />
            </label>
          </div>
        </section>

        {sourceNote && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
            {sourceNote}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        {result && result.verified && (
          <section className="space-y-4 rounded-2xl border-2 border-emerald-500/60 bg-emerald-50/70 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-emerald-950">
                  Sello Criptográfico Verificado en Enclave TEE
                </h2>
                <p className="text-xs text-emerald-800">
                  La huella coincide con un registro inmutable sellado en
                  Cifrate / Terminal 3.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  ID Evidencia
                </span>
                <span className="break-all font-mono text-xs text-slate-900">
                  {result.evidenceId}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Tipo · Modo · Algoritmo
                </span>
                <span className="text-xs font-semibold text-slate-900">
                  {result.evidenceType} · {result.mode} · {result.cipherAlgorithm}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Fecha y hora certificada (T3 TEE)
                </span>
                <span className="text-xs font-semibold text-slate-900">
                  {formatChileAndUtc(result.t3Timestamp ?? result.createdAt)}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  SHA-256 Verificado
                </span>
                <span className="break-all font-mono text-xs text-slate-900">
                  {result.ciphertextHashSha256}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Merkle Root / T3 Map Key
                </span>
                <p className="break-all font-mono text-xs text-slate-900">
                  {result.merkleRoot ?? "No registrado"}
                </p>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-500">
                  {result.t3MapKey}
                </p>
              </div>
              {result.ownerDidPrefix && (
                <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                  <span className="block text-[10px] font-bold uppercase text-slate-500">
                    DID Soberano Emisor (prefijo truncado)
                  </span>
                  <span className="font-mono text-xs text-slate-800">
                    {result.ownerDidPrefix}
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {result && !result.verified && (
          <section className="flex items-start gap-3 rounded-2xl border-2 border-rose-400/70 bg-rose-50 p-5">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" />
              <div>
                <h2 className="text-base font-bold text-rose-950">
                  Sello no encontrado o alterado
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-rose-800">
                  No existe un registro en Cifrate / T3N con esa combinación de
                  hash SHA-256 o Merkle Root. Verifica que copiaste la huella del
                  paquete cifrado original sin alteraciones.
                </p>
              </div>
            </section>
          )}
          </>
        )}

        {activeTab === "credential" && (
          <>
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <form
                onSubmit={(e) => void handleCredentialSubmit(e)}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t(
                      "VC Receipt ID (credencial emitida al miembro)",
                      "VC Receipt ID (member issued credential)"
                    )}
                  </label>
                  <input
                    type="text"
                    value={vcInput}
                    onChange={(e) => setVcInput(e.target.value)}
                    placeholder="Ej. vc_..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t(
                      "Space DID (opcional si ingresas VC Receipt ID)",
                      "Space DID (optional if VC Receipt ID is provided)"
                    )}
                  </label>
                  <input
                    type="text"
                    value={spaceDidInput}
                    onChange={(e) => setSpaceDidInput(e.target.value)}
                    placeholder="Ej. did:t3n:..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={vcLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1220] px-4 py-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Search className="h-4 w-4" />
                  {vcLoading
                    ? t("Consultando registro T3N...", "Querying T3N registry...")
                    : t("Verificar credencial", "Verify Credential")}
                </button>
              </form>
            </section>

            {vcError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-800">
                {vcError}
              </div>
            )}

            {vcResult && vcResult.verified && (
              <section className="space-y-4 rounded-2xl border-2 border-emerald-500/60 bg-emerald-50/70 p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
                  <div>
                    <h2 className="text-base font-bold text-emerald-950">
                      {vcResult.spaceResolved
                        ? t(
                            "Espacio Soberano Verificado en T3N",
                            "Sovereign Space Verified on T3N"
                          )
                        : t(
                            "Credencial Verificable Activa",
                            "Active Verifiable Credential"
                          )}
                    </h2>
                    <p className="text-xs text-emerald-800">
                      {vcResult.spaceResolved
                        ? t(
                            "El Space DID está registrado en Cifrate y actúa como emisor soberano de credenciales.",
                            "This Space DID is registered in Cifrate as a sovereign credential issuer."
                          )
                        : t(
                            "La credencial es auténtica y permanece vigente en el Espacio emisor (Zero-Knowledge).",
                            "This credential is authentic and active in the issuing Space (Zero-Knowledge)."
                          )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200 bg-white p-3">
                    <span className="block text-[10px] font-bold uppercase text-slate-500">
                      {t("Espacio Emisor", "Issuing Space")}
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      {vcResult.issuerSpaceName}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-teal-700">
                      {vcResult.issuerSpaceType}
                    </span>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-white p-3">
                    <span className="block text-[10px] font-bold uppercase text-slate-500">
                      {vcResult.spaceResolved
                        ? t("Miembros Verificados", "Verified Members")
                        : t("Credencial / Rol", "Credential / Role")}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {vcResult.vcRoleLabel}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-semibold text-emerald-800">
                      {vcResult.spaceResolved
                        ? `${vcResult.activeMembersCount ?? 0} ${t("activos", "active")}`
                        : `${vcResult.role} · ${vcResult.status}`}
                    </span>
                  </div>

                  {vcResult.issuerSpaceDidT3n && (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Space DID Emisor
                      </span>
                      <span className="break-all font-mono text-xs text-slate-900">
                        {vcResult.issuerSpaceDidT3n}
                      </span>
                    </div>
                  )}

                  {!vcResult.spaceResolved && vcResult.vcReceiptId && (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        VC Receipt ID
                      </span>
                      <span className="break-all font-mono text-xs text-slate-900">
                        {vcResult.vcReceiptId}
                      </span>
                    </div>
                  )}

                  {!vcResult.spaceResolved && vcResult.holderDidPrefix && (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        {t(
                          "DID Portador (prefijo Zero-Knowledge)",
                          "Holder DID (Zero-Knowledge prefix)"
                        )}
                      </span>
                      <span className="font-mono text-xs text-slate-800">
                        {vcResult.holderDidPrefix}
                      </span>
                    </div>
                  )}

                  <div
                    className={`rounded-xl border border-emerald-200 bg-white p-3 ${
                      vcResult.spaceResolved ? "sm:col-span-2" : ""
                    }`}
                  >
                    <span className="block text-[10px] font-bold uppercase text-slate-500">
                      {t("Fecha de Emisión", "Issued At")}
                    </span>
                    <span className="text-xs font-semibold text-slate-900">
                      {formatChileAndUtc(vcResult.issuedAt)}
                    </span>
                  </div>
                </div>
              </section>
            )}

            {vcResult &&
              !vcResult.verified &&
              vcResult.status === "REVOKED" && (
                <section className="space-y-3 rounded-2xl border-2 border-amber-500/70 bg-amber-50 p-5">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
                    <div>
                      <h2 className="text-base font-bold text-amber-950">
                        {t("Credencial Revocada", "Revoked Credential")}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-amber-900">
                        {t(
                          "Esta credencial existió pero fue revocada por la administración del Espacio y ya no es válida.",
                          "This credential existed but was revoked by Space administration and is no longer valid."
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-white p-3 text-xs sm:grid-cols-2">
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        {t("Credencial", "Credential")}
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {vcResult.vcRoleLabel}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        {t("Espacio Emisor", "Issuing Space")}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {vcResult.issuerSpaceName}
                      </span>
                    </div>
                    {vcResult.issuerSpaceDidT3n && (
                      <div className="sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-500">
                          Space DID
                        </span>
                        <span className="break-all font-mono text-slate-800">
                          {vcResult.issuerSpaceDidT3n}
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              )}

            {vcResult && !vcResult.verified && !vcResult.status && (
              <section className="flex items-start gap-3 rounded-2xl border-2 border-rose-400/70 bg-rose-50 p-5">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" />
                <div>
                  <h2 className="text-base font-bold text-rose-950">
                    {t(
                      "Credencial o Space DID no encontrado",
                      "Credential or Space DID not found"
                    )}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-rose-800">
                    {t(
                      "No existe una Verifiable Credential ni un Space DID registrado con ese identificador en Cifrate / T3N.",
                      "No Verifiable Credential or Space DID matches that identifier in Cifrate / T3N."
                    )}
                  </p>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7F7F4] text-sm text-slate-600">
          Cargando verificador forense...
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
