"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cpu, Fingerprint, RefreshCw, ShieldCheck } from "lucide-react";
import type { T3MetricsResponse } from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";

export default function ImpactDashboardPage() {
  const [metrics, setMetrics] = useState<T3MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getT3Metrics();
      setMetrics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando métricas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/vault"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-white">
                Tracción Verificable T3
              </h1>
              <p className="text-xs text-slate-400">
                Telemetría en vivo para Terminal 3 Build+Scale
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            aria-label="Actualizar métricas"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {metrics && (
          <>
            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-teal-500/30 bg-slate-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-teal-300">
                  <Fingerprint className="h-4 w-4" /> DIDs Únicos
                </div>
                <div className="mt-2 text-3xl font-bold text-white">
                  {metrics.uniqueDidsTotal}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {metrics.usersCount} usuarias + {metrics.verifiedGuardiansCount} guardianas
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/30 bg-slate-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-sky-300">
                  <Cpu className="h-4 w-4" /> Créditos T3
                </div>
                <div className="mt-2 text-3xl font-bold text-white">
                  {metrics.totalCreditsConsumed}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {metrics.totalTelemetryOps} operaciones en enclave
                </p>
              </div>
            </section>

            <section className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Invocaciones Agent Command</span>
                <span className="font-bold text-white">
                  {metrics.invocationsCount}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Evidencias Selladas (TEE)</span>
                <span className="font-bold text-white">
                  {metrics.sealedEvidencesCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Políticas Delegadas Activas</span>
                <span className="font-bold text-white">
                  {metrics.policiesDelegatedCount}
                </span>
              </div>
            </section>

            <section className="space-y-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4" /> Enclave Terminal 3 ({metrics.t3Runtime.mode.toUpperCase()} · {metrics.t3Runtime.env})
              </div>
              <p className="text-slate-300">
                WASM: {metrics.t3Runtime.wasmLoaded ? "Cargado" : "Pendiente"} · TrustAnchor:{" "}
                {metrics.t3Runtime.trustAnchorVerified ? "Verificado" : "No verificado"}
              </p>
              {metrics.t3Runtime.tenantDid && (
                <p className="break-all font-mono text-[11px] text-sky-300">
                  {metrics.t3Runtime.tenantDid}
                </p>
              )}
              {metrics.t3LiveLedger && (
                <div className="mt-2 space-y-1 border-t border-emerald-500/20 pt-2 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Saldo disponible en T3N:</span>
                    <span className="font-mono font-semibold text-emerald-300">
                      {metrics.t3LiveLedger.availableTokens} tokens
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cargos reales en ledger:</span>
                    <span className="font-mono text-slate-200">
                      {metrics.t3LiveLedger.chargeTxCount} txs · {metrics.t3LiveLedger.totalChargedTokens} tokens
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Estado de crédito T3N:</span>
                    <span className={metrics.t3LiveLedger.creditExhausted ? "text-rose-300" : "text-emerald-300"}>
                      {metrics.t3LiveLedger.creditExhausted ? "Agotado" : "Activo"}
                    </span>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <VaultNav />
    </div>
  );
}
