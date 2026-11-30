"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileJson,
  FileUp,
  Search,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import type { VerifyEvidenceResponse } from "@cifrate/shared";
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
  const initialHash = searchParams.get("hash") ?? "";
  const initialMerkle = searchParams.get("merkle") ?? "";

  const [hashInput, setHashInput] = useState(initialHash);
  const [merkleInput, setMerkleInput] = useState(initialMerkle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyEvidenceResponse | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);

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
            {t(
              "Verificar Sello Forense en Terminal 3 TEE",
              "Verify Forensic Seal on Terminal 3 TEE"
            )}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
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
          </p>
        </section>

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
