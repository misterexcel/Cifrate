"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Cpu,
  Database,
  Fingerprint,
  Layers,
  Lock,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import type { T3MetricsResponse } from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";

export default function ImpactDashboardPage() {
  const { t } = useI18n();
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
      setError(
        err instanceof Error
          ? err.message
          : t("Error cargando métricas", "Error loading metrics")
      );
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
                {t("Tracción Verificable T3", "Verifiable T3 Traction")}
              </h1>
              <p className="text-xs text-slate-400">
                {t(
                  "Telemetría en vivo para Terminal 3 Build+Scale",
                  "Live telemetry for Terminal 3 Build+Scale"
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            aria-label={t("Actualizar métricas", "Refresh metrics")}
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
                  <Fingerprint className="h-4 w-4" />{" "}
                  {t("DIDs Únicos", "Unique DIDs")}
                </div>
                <div className="mt-2 text-3xl font-bold text-white">
                  {metrics.uniqueDidsTotal}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {metrics.usersCount} {t("usuarias", "users")} +{" "}
                  {metrics.verifiedGuardiansCount}{" "}
                  {t("guardianas", "guardians")} +{" "}
                  {metrics.verifiedSpaceMembersCount ?? 0}{" "}
                  {t("miembros", "members")}
                  {(metrics.spaceDidsCount ?? 0) > 0
                    ? ` + ${metrics.spaceDidsCount} ${t("espacios", "spaces")}`
                    : ""}
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/30 bg-slate-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-sky-300">
                  <Cpu className="h-4 w-4" /> {t("Créditos T3", "T3 Credits")}
                </div>
                <div className="mt-2 text-3xl font-bold text-white">
                  {metrics.totalCreditsConsumed}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {metrics.totalTelemetryOps}{" "}
                  {t("operaciones en enclave", "enclave operations")}
                </p>
              </div>
            </section>

            <section className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <Layers className="h-3.5 w-3.5 text-teal-400" />
                  {t("Espacios Soberanos (Ecosistema)", "Sovereign Spaces (Ecosystem)")}
                </span>
                <span className="font-bold text-white">
                  {metrics.spacesCount ?? 0} ({metrics.verifiedSpaceMembersCount ?? 0}{" "}
                  {t("miembros VC", "VC members")})
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">
                  {t("Invocaciones Agent Command", "Agent Command Invocations")}
                </span>
                <span className="font-bold text-white">
                  {metrics.invocationsCount}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">
                  {t("Evidencias Selladas (TEE)", "Sealed Evidences (TEE)")}
                </span>
                <span className="font-bold text-white">
                  {metrics.sealedEvidencesCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  {t("Políticas Delegadas Activas", "Active Delegated Policies")}
                </span>
                <span className="font-bold text-white">
                  {metrics.policiesDelegatedCount}
                </span>
              </div>
            </section>

            {metrics.guardianMetrics && (
              <section className="space-y-3 rounded-2xl border border-indigo-500/30 bg-slate-900 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-indigo-300">
                    <Database className="h-4 w-4" />
                    {t("T3N KV Map & Guardian AI", "T3N KV Map & Guardian AI")}
                  </div>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-teal-300">
                    {metrics.guardianMetrics.storageMode === "t3n_tee"
                      ? "TEE LIVE"
                      : "LOCAL FALLBACK"}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    {t(
                      "Sesiones / DIDs Demo (Modo Sandbox):",
                      "Demo Sessions / DIDs (Sandbox Mode):"
                    )}
                  </span>
                  <span className="font-mono text-sm font-bold text-amber-300">
                    {metrics.guardianMetrics.sandboxSessionsCount ?? 0}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-400">
                      {t("Registros T3N KV", "T3N KV Records")}
                    </div>
                    <div className="mt-1 text-2xl font-bold text-white">
                      {metrics.guardianMetrics.kvRecordsCount.total}
                    </div>
                    <div className="mt-1 space-y-0.5 text-[10px] text-slate-400">
                      <div>
                        {t("Salud", "Health")}:{" "}
                        <span className="text-slate-200">
                          {metrics.guardianMetrics.kvRecordsCount["profile:health"]}
                        </span>{" "}
                        · {t("Lugares", "Places")}:{" "}
                        <span className="text-slate-200">
                          {metrics.guardianMetrics.kvRecordsCount["context:location_pins"]}
                        </span>
                      </div>
                      <div>
                        {t("Horarios", "Schedule")}:{" "}
                        <span className="text-slate-200">
                          {metrics.guardianMetrics.kvRecordsCount["context:schedule"]}
                        </span>{" "}
                        · {t("Políticas", "Policies")}:{" "}
                        <span className="text-slate-200">
                          {metrics.guardianMetrics.kvRecordsCount["permissions:guardian"]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <ShieldAlert className="h-3.5 w-3.5 text-sky-400" />
                      {t("Alertas Guardian AI", "Guardian AI Dispatches")}
                    </div>
                    <div className="mt-1 text-2xl font-bold text-white">
                      {metrics.guardianMetrics.guardianDispatchesCount}
                    </div>
                    <div className="mt-1 space-y-0.5 text-[10px] text-slate-400">
                      <div>
                        {t("Llaves leídas", "Keys read")}:{" "}
                        <span className="text-emerald-300">
                          {metrics.guardianMetrics.totalKeysRead}
                        </span>
                      </div>
                      <div>
                        {t("Bloqueadas", "Blocked")}:{" "}
                        <span className="text-rose-300">
                          {metrics.guardianMetrics.totalKeysBlocked}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-[11px]">
                  <span className="text-slate-400">
                    {t("Enrutamiento por destinatario:", "Routing by recipient:")}
                  </span>
                  <span className="font-mono text-slate-200">
                    H:{metrics.guardianMetrics.byRecipient.hospital} · P:
                    {metrics.guardianMetrics.byRecipient.police} · IC:
                    {metrics.guardianMetrics.byRecipient.inner_circle}
                  </span>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                      <Lock className="h-3.5 w-3.5 text-teal-400" />
                      {t(
                        "Últimos eventos auditables (sin datos en claro)",
                        "Recent auditable events (zero plaintext)"
                      )}
                    </span>
                    <Link
                      href="/vault/guardian"
                      className="text-[11px] font-semibold text-sky-300 hover:underline"
                    >
                      {t("Configurar / Simular →", "Configure / Simulate →")}
                    </Link>
                  </div>

                  {metrics.guardianMetrics.recentAuditLogs.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-center text-[11px] text-slate-500">
                      {t(
                        "Sin simulaciones del Guardian AI todavía. Ejecuta una desde Bóveda Privada & Guardian AI.",
                        "No Guardian AI simulations yet. Run one from Private Vault & Guardian AI."
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {metrics.guardianMetrics.recentAuditLogs
                        .slice(0, 5)
                        .map((log) => (
                          <div
                            key={log.dispatchId}
                            className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-sky-300">
                                {log.dispatchId}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {log.incidentType} · {log.mode}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {log.keysReadFromKv.map((k) => (
                                <span
                                  key={`r-${log.dispatchId}-${k}`}
                                  className="rounded bg-emerald-950/70 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                                >
                                  READ: {k}
                                </span>
                              ))}
                              {log.keysDeniedByPolicy.map((k) => (
                                <span
                                  key={`b-${log.dispatchId}-${k}`}
                                  className="rounded bg-rose-950/70 px-1.5 py-0.5 font-mono text-[10px] text-rose-300"
                                >
                                  BLOCKED: {k}
                                </span>
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-400">
                              {log.recipientAudits.map((r) => (
                                <span
                                  key={`${log.dispatchId}-${r.recipient}`}
                                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5"
                                >
                                  {r.recipient}: {r.keysShared.length}{" "}
                                  {t("llaves", "keys")}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="space-y-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />{" "}
                {t("Enclave Terminal 3", "Terminal 3 Enclave")} (
                {metrics.t3Runtime.mode.toUpperCase()} · {metrics.t3Runtime.env})
              </div>
              <p className="text-slate-300">
                WASM:{" "}
                {metrics.t3Runtime.wasmLoaded
                  ? t("Cargado", "Loaded")
                  : t("Pendiente", "Pending")}{" "}
                · TrustAnchor:{" "}
                {metrics.t3Runtime.trustAnchorVerified
                  ? t("Verificado", "Verified")
                  : t("No verificado", "Unverified")}
              </p>
              {metrics.t3Runtime.tenantDid && (
                <p className="break-all font-mono text-[11px] text-sky-300">
                  {metrics.t3Runtime.tenantDid}
                </p>
              )}
              {metrics.t3LiveLedger && (
                <div className="mt-2 space-y-1 border-t border-emerald-500/20 pt-2 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      {t("Saldo disponible en T3N:", "Available T3N balance:")}
                    </span>
                    <span className="font-mono font-semibold text-emerald-300">
                      {metrics.t3LiveLedger.availableTokens} tokens
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      {t("Cargos reales en ledger:", "Real ledger charges:")}
                    </span>
                    <span className="font-mono text-slate-200">
                      {metrics.t3LiveLedger.chargeTxCount} txs ·{" "}
                      {metrics.t3LiveLedger.totalChargedTokens} tokens
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      {t("Estado de crédito T3N:", "T3N credit status:")}
                    </span>
                    <span
                      className={
                        metrics.t3LiveLedger.creditExhausted
                          ? "text-rose-300"
                          : "text-emerald-300"
                      }
                    >
                      {metrics.t3LiveLedger.creditExhausted
                        ? t("Agotado", "Exhausted")
                        : t("Activo", "Active")}
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section className="flex flex-wrap gap-2.5">
              <Link
                href="/vault/drill"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <PlayCircle className="h-4 w-4" />
                {t("Simulacro Guiado (2 min)", "Guided Drill (2 min)")}
              </Link>
              <Link
                href="/verify"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4 text-teal-400" />
                {t("Verificador /verify", "Public /verify")}
              </Link>
            </section>
          </>
        )}
      </main>

      <VaultNav />
    </div>
  );
}
