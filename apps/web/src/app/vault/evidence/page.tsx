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
  Square,
  Trash2,
  Unlock
} from "lucide-react";
import type { EvidenceRecordDto, EvidenceType, ExecutionMode } from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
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
import {
  base64ToBytes,
  computeSha256Hex,
  decryptBufferAesGcm,
  encryptBufferAesGcm
} from "@/lib/web-crypto";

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
  const { t } = useI18n();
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

  // Descifrado pericial local en RAM
  const [decryptOpen, setDecryptOpen] = useState(false);
  const [decryptEvidenceId, setDecryptEvidenceId] = useState("");
  const [decryptEvidenceType, setDecryptEvidenceType] =
    useState<EvidenceType>("DOCUMENT");
  const [decryptKeyB64, setDecryptKeyB64] = useState("");
  const [decryptIvB64, setDecryptIvB64] = useState("");
  const [localEncBase64, setLocalEncBase64] = useState<string | null>(null);
  const [localEncName, setLocalEncName] = useState<string | null>(null);
  const [decryptBusy, setDecryptBusy] = useState(false);
  const [decryptedMediaUrl, setDecryptedMediaUrl] = useState<string | null>(
    null
  );
  const [decryptedMediaType, setDecryptedMediaType] =
    useState<EvidenceType | null>(null);
  const [decryptedText, setDecryptedText] = useState<string | null>(null);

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

  function clearDecryptedFromRam() {
    if (decryptedMediaUrl) {
      URL.revokeObjectURL(decryptedMediaUrl);
    }
    setDecryptedMediaUrl(null);
    setDecryptedMediaType(null);
    setDecryptedText(null);
  }

  useEffect(() => {
    return () => {
      if (decryptedMediaUrl) {
        URL.revokeObjectURL(decryptedMediaUrl);
      }
    };
  }, [decryptedMediaUrl]);

  function handleDownloadJson(item: EvidenceRecordDto) {
    downloadForensicCertificateJson(item, {
      localKeyBase64: localKeys[item.id],
      localIvBase64: item.ivBase64 ?? localIvs[item.id]
    });
  }

  function handleOpenPdf(item: EvidenceRecordDto) {
    const opened = openPrintableForensicPdf(item, {
      localKeyBase64: localKeys[item.id],
      localIvBase64: item.ivBase64 ?? localIvs[item.id]
    });
    if (!opened) {
      setError(
        "Tu navegador bloqueó la ventana de impresión. Permite popups o descarga el certificado JSON."
      );
    }
  }

  async function handleDownloadEnc(item: EvidenceRecordDto) {
    setError(null);
    setBusy(true);
    try {
      const blobRes = await apiClient.getEvidenceBlob(item.id);
      const cipherBytes = base64ToBytes(blobRes.ciphertextBase64);
      const actualSha = await computeSha256Hex(cipherBytes);
      if (actualSha !== blobRes.ciphertextHashSha256.toLowerCase()) {
        throw new Error("Integridad SHA-256 no coincide al descargar .enc");
      }
      const copy = new Uint8Array(cipherBytes);
      const blob = new Blob([copy.buffer], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cifrate-evidencia-${item.id.slice(0, 8)}.enc`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback("Paquete cifrado .enc descargado e íntegro (SHA-256 verificado).");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo descargar el archivo .enc"
      );
    } finally {
      setBusy(false);
    }
  }

  function openDecryptForItem(item: EvidenceRecordDto) {
    clearDecryptedFromRam();
    setDecryptEvidenceId(item.id);
    setDecryptEvidenceType(item.evidenceType);
    setDecryptKeyB64(localKeys[item.id] ?? "");
    setDecryptIvB64(item.ivBase64 ?? localIvs[item.id] ?? "");
    setLocalEncBase64(null);
    setLocalEncName(null);
    setDecryptOpen(true);
  }

  async function handleLoadCertIntoDecrypt(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const parsed = JSON.parse(await file.text()) as {
        evidenceId?: string;
        evidenceType?: EvidenceType;
        localAes256KeyBase64?: string;
        localIvBase64?: string;
      };
      if (parsed.evidenceId) setDecryptEvidenceId(parsed.evidenceId);
      if (parsed.evidenceType) setDecryptEvidenceType(parsed.evidenceType);
      if (
        parsed.localAes256KeyBase64 &&
        !parsed.localAes256KeyBase64.startsWith("GUARDADA_")
      ) {
        setDecryptKeyB64(parsed.localAes256KeyBase64);
      }
      if (parsed.localIvBase64 && !parsed.localIvBase64.startsWith("GUARDADO_")) {
        setDecryptIvB64(parsed.localIvBase64);
      }
      setFeedback(`Datos cargados desde ${file.name}.`);
    } catch {
      setError("No se pudo leer el certificado JSON.");
    }
  }

  async function handleLoadLocalEnc(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    setLocalEncBase64(btoa(binary));
    setLocalEncName(file.name);
  }

  async function handleDecryptNow(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    clearDecryptedFromRam();
    if (!decryptKeyB64.trim() || !decryptIvB64.trim()) {
      setError("Necesitas la llave AES-256 (Base64) y el IV para descifrar.");
      return;
    }

    setDecryptBusy(true);
    try {
      let ciphertextBase64 = localEncBase64;
      let resolvedType = decryptEvidenceType;

      if (!ciphertextBase64) {
        if (!decryptEvidenceId.trim()) {
          throw new Error(
            "Selecciona una evidencia de la lista o carga un archivo .enc local."
          );
        }
        const blobRes = await apiClient.getEvidenceBlob(decryptEvidenceId.trim());
        ciphertextBase64 = blobRes.ciphertextBase64;
        resolvedType = blobRes.evidenceType;
      }

      const plainBytes = await decryptBufferAesGcm({
        ciphertextBase64,
        ivBase64: decryptIvB64.trim(),
        keyBase64: decryptKeyB64.trim()
      });

      const plainCopy = new Uint8Array(plainBytes);
      try {
        if (resolvedType === "DOCUMENT") {
          const decoded = new TextDecoder().decode(plainCopy);
          try {
            const parsed = JSON.parse(decoded) as Record<string, unknown>;
            setDecryptedText(JSON.stringify(parsed, null, 2));
          } catch {
            setDecryptedText(decoded);
          }
          setDecryptedMediaType("DOCUMENT");
        } else {
          const mime =
            resolvedType === "AUDIO" ? "audio/webm" : "image/jpeg";
          const url = URL.createObjectURL(
            new Blob([plainCopy.buffer], { type: mime })
          );
          setDecryptedMediaUrl(url);
          setDecryptedMediaType(resolvedType);
        }
      } finally {
        plainBytes.fill(0);
        plainCopy.fill(0);
      }
    } catch {
      setError(
        "No se pudo descifrar en RAM. Verifica que la llave AES-256, el IV y el archivo .enc correspondan."
      );
    } finally {
      setDecryptBusy(false);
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
              {t("Bóveda Forense E2EE", "E2EE Forensic Vault")}
            </h1>
            <p className="text-xs text-slate-400">
              {t(
                "Cifrado AES-256-GCM en RAM (sin galería) + sello Merkle TEE",
                "In-RAM AES-256-GCM encryption (no gallery) + TEE Merkle seal"
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <LanguageToggle variant="dark" />
            <Link
              href="/verify"
              className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-900/40"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              /verify
            </Link>
          </div>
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
              <Lock className="h-4 w-4" /> {t("Captura Cifrada en Origen", "Encrypted Client Capture")}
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
                  <span>{t("Detener", "Stop")} ({formatElapsed(recordingSeconds)})</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 text-indigo-400" /> {t("Grabar Audio RAM", "Record RAM Audio")}
                </>
              )}
            </button>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-950 py-4 text-xs font-semibold text-slate-200 transition hover:border-indigo-400">
              <Camera className="h-5 w-5 text-teal-400" />
              <span>
                {busy
                  ? t("Cifrando...", "Encrypting...")
                  : nativeMode
                    ? t("Archivo / PDF", "File / PDF")
                    : t("Foto / Archivo", "Photo / File")}
              </span>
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
              {t("Bitácora de Incidentes Cifrada (E2EE)", "Encrypted Incident Log (E2EE)")}
            </span>
            <span className="text-[11px] text-teal-300">
              {logOpen ? t("Ocultar", "Hide") : t("Registrar relato", "Write entry")}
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
                    <button
                      type="button"
                      onClick={() => void handleDownloadEnc(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-700"
                    >
                      <Download className="h-3 w-3" /> .enc
                    </button>
                    <button
                      type="button"
                      onClick={() => openDecryptForItem(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-950/50 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-900/50"
                    >
                      <Unlock className="h-3 w-3" /> Descifrar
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

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <button
            type="button"
            onClick={() => setDecryptOpen((prev) => !prev)}
            className="flex w-full items-center justify-between text-xs font-bold text-indigo-300"
          >
            <span className="inline-flex items-center gap-1.5">
              <Unlock className="h-4 w-4" />
              Descifrado Pericial Local (100% en RAM)
            </span>
            <span className="text-[11px] text-slate-400">
              {decryptOpen ? "Ocultar" : "Abrir herramienta"}
            </span>
          </button>

          {decryptOpen && (
            <form
              onSubmit={(e) => void handleDecryptNow(e)}
              className="space-y-2.5 border-t border-slate-800 pt-3 text-xs"
            >
              <div className="flex flex-wrap gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-[11px] font-semibold text-teal-300 hover:border-teal-500">
                  Cargar Certificado .json
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleLoadCertIntoDecrypt(e)}
                    className="hidden"
                  />
                </label>
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-[11px] font-semibold text-sky-300 hover:border-sky-500">
                  {localEncName ? localEncName : "Cargar .enc local (opcional)"}
                  <input
                    type="file"
                    onChange={(e) => void handleLoadLocalEnc(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <input
                type="text"
                value={decryptKeyB64}
                onChange={(e) => setDecryptKeyB64(e.target.value)}
                placeholder="Llave AES-256 Base64 (del certificado JSON)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-white outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={decryptIvB64}
                onChange={(e) => setDecryptIvB64(e.target.value)}
                placeholder="IV Base64"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-white outline-none focus:border-indigo-500"
              />

              <button
                type="submit"
                disabled={decryptBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Unlock className="h-3.5 w-3.5" />
                {decryptBusy ? "Descifrando en RAM..." : "Descifrar localmente"}
              </button>

              {(decryptedText || decryptedMediaUrl) && (
                <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-slate-950 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-300">
                      Contenido descifrado solo en RAM
                    </span>
                    <button
                      type="button"
                      onClick={clearDecryptedFromRam}
                      className="inline-flex items-center gap-1 rounded bg-rose-950/70 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-900"
                    >
                      <Trash2 className="h-3 w-3" /> Limpiar de RAM
                    </button>
                  </div>
                  {decryptedText && (
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-2 font-mono text-[11px] text-slate-200">
                      {decryptedText}
                    </pre>
                  )}
                  {decryptedMediaUrl && decryptedMediaType === "AUDIO" && (
                    <audio controls src={decryptedMediaUrl} className="w-full" />
                  )}
                  {decryptedMediaUrl && decryptedMediaType === "IMAGE" && (
                    <img
                      src={decryptedMediaUrl}
                      alt="Evidencia descifrada en RAM"
                      className="max-h-64 w-full rounded-lg object-contain"
                    />
                  )}
                </div>
              )}
            </form>
          )}
        </section>
      </main>

      <VaultNav />
    </div>
  );
}
