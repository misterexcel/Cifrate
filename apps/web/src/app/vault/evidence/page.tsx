"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  Lock,
  Mic,
  Square
} from "lucide-react";
import type { EvidenceRecordDto, EvidenceType, ExecutionMode } from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { vibrateSilently } from "@/lib/native-bridge";
import { encryptBufferAesGcm } from "@/lib/web-crypto";

export default function EvidenceVaultPage() {
  const router = useRouter();
  const [evidences, setEvidences] = useState<EvidenceRecordDto[]>([]);
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localKeys, setLocalKeys] = useState<Record<string, string>>({});

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const loadEvidences = useCallback(async () => {
    try {
      const res = await apiClient.listEvidence();
      setEvidences(res.evidences);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando bóveda";
      if (msg.toLowerCase().includes("sesión") || msg.toLowerCase().includes("autentic")) {
        router.replace("/");
        return;
      }
      setError(msg);
    }
  }, [router]);

  useEffect(() => {
    void loadEvidences();
  }, [loadEvidences]);

  async function encryptAndSeal(plainBytes: Uint8Array, evidenceType: EvidenceType) {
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
      vibrateSilently(40);
      setFeedback(
        `Evidencia cifrada (AES-256-GCM) y sellada en enclave TEE (${sealed.mode}).`
      );
      await loadEvidences();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo sellar la evidencia"
      );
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
        await encryptAndSeal(bytes, "AUDIO");
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError("No se pudo acceder al micrófono (permiso denegado o no disponible).");
    }
  }

  function downloadCertificate(item: EvidenceRecordDto) {
    const cert = {
      protocol: "Cifrate Forensic Seal v1 (Terminal 3 Network)",
      evidenceId: item.id,
      evidenceType: item.evidenceType,
      mode: item.mode,
      cipherAlgorithm: item.cipherAlgorithm,
      ciphertextHashSha256: item.ciphertextHashSha256,
      t3MapKey: item.t3MapKey,
      merkleRoot: item.merkleRoot,
      t3Timestamp: item.t3Timestamp,
      localAes256KeyBase64: localKeys[item.id] ?? "GUARDADA_SOLO_EN_SESION_ORIGEN"
    };
    const blob = new Blob([JSON.stringify(cert, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cifrate-certificado-${item.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
              Bóveda Forense E2EE
            </h1>
            <p className="text-xs text-slate-400">
              Cifrado AES-256-GCM en RAM (sin galería) + sello Merkle TEE
            </p>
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
                  <Square className="h-5 w-5 text-rose-400" /> Detener y Sellar
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 text-indigo-400" /> Grabar Audio RAM
                </>
              )}
            </button>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-950 py-4 text-xs font-semibold text-slate-200 transition hover:border-indigo-400">
              <Camera className="h-5 w-5 text-teal-400" />
              <span>{busy ? "Cifrando..." : "Foto / Archivo"}</span>
              <input
                type="file"
                accept="image/*,audio/*,application/pdf"
                capture="environment"
                disabled={busy || recording}
                onChange={(e) => void handleFileCapture(e)}
                className="hidden"
              />
            </label>
          </div>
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
                className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">
                    {item.evidenceType} · {item.mode}
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadCertificate(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-teal-300 hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Certificado
                  </button>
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
