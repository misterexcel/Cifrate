"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  MapPin,
  Mic,
  NotebookPen,
  Printer,
  ShieldCheck,
  Square
} from "lucide-react";
import type { EvidenceRecordDto, EvidenceType, ExecutionMode } from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import {
  downloadForensicCertificateJson,
  openPrintableForensicPdf
} from "@/lib/forensic-certificate";
import {
  captureSecurePhotoBytes,
  getCoarseLocation,
  isNativePlatform,
  vibrateSilently
} from "@/lib/native-bridge";
import { encryptBufferAesGcm } from "@/lib/web-crypto";

const INCIDENT_CATEGORIES = [
  "Acoso / Hostigamiento",
  "Amenaza",
  "Agresión física",
  "Violencia digital",
  "Otro"
] as const;

function formatElapsed(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function EvidenceVaultPage() {
  const router = useRouter();
  const [evidences, setEvidences] = useState<EvidenceRecordDto[]>([]);
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localKeys, setLocalKeys] = useState<Record<string, string>>({});
  const [localIvs, setLocalIvs] = useState<Record<string, string>>({});
  const [nativeMode, setNativeMode] = useState(false);
  const [locating, setLocating] = useState(false);

  // Bitácora de incidentes E2EE
  const [logOpen, setLogOpen] = useState(false);
  const [incidentCategory, setIncidentCategory] = useState<string>(
    INCIDENT_CATEGORIES[0]
  );
  const [incidentLocation, setIncidentLocation] = useState("");
  const [incidentNarrative, setIncidentNarrative] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const loadEvidences = useCallback(async () => {
    try {
      const res = await apiClient.listEvidence();
      setEvidences(res.evidences);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando bóveda";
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
    setNativeMode(isNativePlatform());
    void loadEvidences();
  }, [loadEvidences]);

  useEffect(() => {
    if (!recording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);

  async function encryptAndSeal(
    plainBytes: Uint8Array,
    evidenceType: EvidenceType,
    customFeedback?: string
  ) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const pkg = await encryptBufferAesGcm(plainBytes);
      const sealed = await apiClient.sealEvidence({
        evidenceType,
        mode,
        ciphertextBase64: pkg.ciphertextBase64,
        ivBase64: pkg.ivBase64,
        ciphertextHashSha256: pkg.ciphertextHashSha256
      });
      setLocalKeys((prev) => ({
        ...prev,
        [sealed.id]: pkg.ephemeralKeyBase64
      }));
      setLocalIvs((prev) => ({
        ...prev,
        [sealed.id]: pkg.ivBase64
      }));
      vibrateSilently(40);
      setFeedback(
        customFeedback ??
          `Evidencia cifrada (AES-256-GCM) y sellada en enclave TEE (${sealed.mode}).`
      );
      await loadEvidences();
      return sealed;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo sellar la evidencia"
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleFileCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const kind: EvidenceType = file.type.startsWith("image/")
      ? "IMAGE"
      : file.type.startsWith("audio/")
        ? "AUDIO"
        : "DOCUMENT";
    await encryptAndSeal(bytes, kind);
  }

  async function handleNativeSecureCamera() {
    setError(null);
    setFeedback(null);
    const bytes = await captureSecurePhotoBytes();
    if (!bytes) return;
    await encryptAndSeal(
      bytes,
      "IMAGE",
      `Foto capturada en RAM sin guardarse en galería, cifrada AES-256-GCM y sellada en TEE (${mode}).`
    );
  }

  async function handleAttachApproxLocation() {
    setLocating(true);
    setError(null);
    try {
      const coords = await getCoarseLocation();
      if (!coords) {
        setError("No se pudo obtener ubicación aproximada (permiso denegado o GPS apagado).");
        return;
      }
      setIncidentLocation(`Aprox. ${coords.lat}, ${coords.lng}`);
      vibrateSilently(25);
    } finally {
      setLocating(false);
    }
  }

  async function toggleAudioRecording() {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    setError(null);
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        chunksRef.current = [];
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await encryptAndSeal(
          bytes,
          "AUDIO",
          `Audio grabado en RAM, cifrado AES-256-GCM y sellado en enclave TEE (${mode}).`
        );
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError(
        "No se pudo acceder al micrófono (permiso denegado o no disponible)."
      );
    }
  }

  async function handleSealIncidentLog(e: React.FormEvent) {
    e.preventDefault();
    const narrative = incidentNarrative.trim();
    if (narrative.length < 10) {
      setError("Describe brevemente lo ocurrido (al menos 10 caracteres).");
      return;
    }

    const payload = {
      schema: "cifrate-incident-log-v1",
      recordedAt: new Date().toISOString(),
      category: incidentCategory,
      location: incidentLocation.trim() || "No especificada",
      narrative
    };
    const plainBytes = new TextEncoder().encode(JSON.stringify(payload));
    const sealed = await encryptAndSeal(
      plainBytes,
      "DOCUMENT",
      `Bitácora de incidente cifrada E2EE y sellada en enclave TEE (${mode}).`
    );

    if (sealed) {
      setIncidentNarrative("");
      setIncidentLocation("");
      setLogOpen(false);
    }
  }

  function handleDownloadJson(item: EvidenceRecordDto) {
    downloadForensicCertificateJson(item, {
      localKeyBase64: localKeys[item.id],
      localIvBase64: localIvs[item.id]
    });
  }

  function handleOpenPdf(item: EvidenceRecordDto) {
    const opened = openPrintableForensicPdf(item, {
      localKeyBase64: localKeys[item.id],
      localIvBase64: localIvs[item.id]
    });
    if (!opened) {
      setError(
        "Tu navegador bloqueó la ventana de impresión. Permite popups o descarga el certificado JSON."
      );
    }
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
              Bóveda Forense E2EE
            </h1>
            <p className="text-xs text-slate-400">
              Cifrado AES-256-GCM en RAM (sin galería) + sello Merkle TEE
            </p>
          </div>
          <Link
            href="/verify"
            className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-900/40"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            /verify
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {feedback && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{feedback}</span>
          </div>
        )}

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
              <Lock className="h-4 w-4" /> Captura Cifrada en Origen
            </span>
            <div className="inline-flex rounded-xl bg-slate-950 p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("SIMULATION")}
                className={`rounded-lg px-2.5 py-1 ${
                  mode === "SIMULATION"
                    ? "bg-sky-600 text-white"
                    : "text-slate-400"
                }`}
              >
                SIMULATION
              </button>
              <button
                type="button"
                onClick={() => setMode("REAL")}
                className={`rounded-lg px-2.5 py-1 ${
                  mode === "REAL"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400"
                }`}
              >
                REAL
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void toggleAudioRecording()}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border py-4 text-xs font-semibold transition ${
                recording
                  ? "border-rose-500 bg-rose-600/20 text-rose-200"
                  : "border-slate-700 bg-slate-950 text-slate-200 hover:border-indigo-400"
              }`}
            >
              {recording ? (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                    <Square className="h-4 w-4 text-rose-400" />
                  </div>
                  <span>Detener ({formatElapsed(recordingSeconds)})</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 text-indigo-400" /> Grabar Audio RAM
                </>
              )}
            </button>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-950 py-4 text-xs font-semibold text-slate-200 transition hover:border-indigo-400">
              <Camera className="h-5 w-5 text-teal-400" />
              <span>{busy ? "Cifrando..." : nativeMode ? "Archivo / PDF" : "Foto / Archivo"}</span>
              <input
                type="file"
                accept="image/*,audio/*,application/pdf"
                capture={nativeMode ? undefined : "environment"}
                disabled={busy || recording}
                onChange={(e) => void handleFileCapture(e)}
                className="hidden"
              />
            </label>
          </div>

          {nativeMode && (
            <button
              type="button"
              disabled={busy || recording}
              onClick={() => void handleNativeSecureCamera()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-teal-950/40 py-2.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-900/50 disabled:opacity-50"
            >
              <Camera className="h-4 w-4 text-teal-300" />
              Cámara Segura (RAM · sin guardar en galería)
            </button>
          )}

          <button
            type="button"
            onClick={() => setLogOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-teal-500/50"
          >
            <span className="inline-flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-teal-400" />
              Bitácora de Incidentes Cifrada (E2EE)
            </span>
            <span className="text-[11px] text-teal-300">
              {logOpen ? "Ocultar" : "Registrar relato"}
            </span>
          </button>

          {logOpen && (
            <form
              onSubmit={(e) => void handleSealIncidentLog(e)}
              className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Categoría
                  </label>
                  <select
                    value={incidentCategory}
                    onChange={(e) => setIncidentCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-teal-500"
                  >
                    {INCIDENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Comuna / Lugar (opcional)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={80}
                      value={incidentLocation}
                      onChange={(e) => setIncidentLocation(e.target.value)}
                      placeholder="Ej. Providencia, Santiago"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-teal-500"
                    />
                    <button
                      type="button"
                      disabled={locating || busy}
                      onClick={() => void handleAttachApproxLocation()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-[11px] font-semibold text-teal-300 hover:bg-slate-800 disabled:opacity-50"
                      title="Adjuntar ubicación aproximada"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {locating ? "..." : "GPS"}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  Relato cronológico (se cifra en tu dispositivo antes de sellar)
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  value={incidentNarrative}
                  onChange={(e) => setIncidentNarrative(e.target.value)}
                  placeholder="Describe fecha aproximada, hechos o contexto para respaldo probatorio..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-teal-500"
                />
              </div>

              <button
                type="submit"
                disabled={busy || recording}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-500 disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                {busy ? "Cifrando y sellando..." : "Cifrar y Sellar Bitácora"}
              </button>
            </form>
          )}
        </section>

        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Evidencias Selladas ({evidences.length})
          </h2>

          {evidences.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-500">
              Aún no has sellado evidencias en esta bóveda.
            </div>
          ) : (
            evidences.map((item) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">
                    {item.evidenceType} · {item.mode}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadJson(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-teal-300 hover:bg-slate-700"
                    >
                      <Download className="h-3 w-3" /> JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenPdf(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-slate-700"
                    >
                      <Printer className="h-3 w-3" /> PDF
                    </button>
                    <Link
                      href={`/verify?hash=${encodeURIComponent(item.ciphertextHashSha256)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/40 px-2 py-1 text-[11px] font-semibold text-teal-200 hover:bg-teal-900/50"
                    >
                      <ShieldCheck className="h-3 w-3" /> Verificar
                    </Link>
                  </div>
                </div>
                <p className="truncate font-mono text-[11px] text-slate-300">
                  SHA-256: {item.ciphertextHashSha256}
                </p>
                {item.merkleRoot && (
                  <p className="truncate font-mono text-[11px] text-sky-300">
                    Merkle: {item.merkleRoot}
                  </p>
                )}
              </div>
            ))
          )}
        </section>
      </main>

      <VaultNav />
    </div>
  );
}
