"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileLock2,
  Plus,
  Power,
  ShieldAlert,
  Sparkles,
  Trash2
} from "lucide-react";
import {
  SPACE_ALERT_PRESETS,
  type AlertAudience,
  type AlertChannel,
  type AlertSeverity,
  type CreateSpaceAlertRuleRequest,
  type EvidenceRecordDto,
  type ExecutionMode,
  type SpaceAlertRuleDto,
  type SpaceSummaryDto
} from "@cifrate/shared";
import { HoldToTriggerButton } from "@/components/HoldToTriggerButton";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";

interface SpaceAlertsPanelProps {
  space: SpaceSummaryDto;
  alertRules: SpaceAlertRuleDto[];
  isAdmin: boolean;
  evidences: EvidenceRecordDto[];
  isPostCreationWizard?: boolean;
  onDismissWizard?: () => void;
  onReload: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const SEVERITY_STYLE: Record<
  AlertSeverity,
  { badge: string; button: string; labelEs: string; labelEn: string }
> = {
  CRITICAL: {
    badge: "border-rose-500/40 bg-rose-500/20 text-rose-200",
    button: "bg-rose-600 hover:bg-rose-500 text-white",
    labelEs: "Crítica",
    labelEn: "Critical"
  },
  URGENT: {
    badge: "border-amber-500/40 bg-amber-500/20 text-amber-200",
    button: "bg-amber-600 hover:bg-amber-500 text-white",
    labelEs: "Urgente",
    labelEn: "Urgent"
  },
  INFO: {
    badge: "border-emerald-500/40 bg-emerald-500/20 text-emerald-200",
    button: "bg-emerald-600 hover:bg-emerald-500 text-white",
    labelEs: "Informativa",
    labelEn: "Info"
  }
};

export function SpaceAlertsPanel({
  space,
  alertRules,
  isAdmin,
  evidences,
  isPostCreationWizard = false,
  onDismissWizard,
  onReload,
  onFeedback,
  onError
}: SpaceAlertsPanelProps) {
  const { locale, t } = useI18n();
  const presets = SPACE_ALERT_PRESETS[space.type] ?? [];

  const [selectedPresetKeys, setSelectedPresetKeys] = useState<string[]>(() =>
    presets.filter((p) => p.recommended).map((p) => p.key)
  );
  const [mode, setMode] = useState<ExecutionMode>("SIMULATION");
  const [triggerNote, setTriggerNote] = useState("");
  const [selectedEvidenceId, setSelectedEvidenceId] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Formulario alerta personalizada
  const [customOpen, setCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [customSeverity, setCustomSeverity] = useState<AlertSeverity>("URGENT");
  const [customChannel, setCustomChannel] = useState<AlertChannel>(
    space.type === "PROTECTION" ? "WHATSAPP_AND_PUSH" : "PUSH"
  );
  const [customAudience, setCustomAudience] = useState<AlertAudience>(
    space.type === "ENTERPRISE" ? "ADMINS_ONLY" : "ALL_MEMBERS"
  );
  const [customHold, setCustomHold] = useState(true);

  const existingKeys = new Set(alertRules.map((r) => r.key));
  const unaddedPresets = presets.filter((p) => !existingKeys.has(p.key));

  function togglePresetKey(key: string) {
    setSelectedPresetKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleActivateSelectedPresets() {
    const toCreate: CreateSpaceAlertRuleRequest[] = presets
      .filter(
        (p) => selectedPresetKeys.includes(p.key) && !existingKeys.has(p.key)
      )
      .map((p) => ({
        key: p.key,
        title: locale === "en" ? p.titleEn : p.titleEs,
        description: locale === "en" ? p.descriptionEn : p.descriptionEs,
        severity: p.severity,
        channel: p.channel,
        audience: p.audience,
        requiresHold: p.requiresHold,
        enabled: true,
        isPreset: true
      }));

    if (toCreate.length === 0) {
      onDismissWizard?.();
      return;
    }

    setBusyId("presets");
    try {
      await apiClient.createSpaceAlerts(space.id, { alerts: toCreate });
      onFeedback(
        t(
          `${toCreate.length} alerta(s) configurada(s) para "${space.name}".`,
          `${toCreate.length} alert(s) configured for "${space.name}".`
        )
      );
      onDismissWizard?.();
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "No se pudieron crear las alertas"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateCustomAlert(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("custom");
    try {
      await apiClient.createSpaceAlerts(space.id, {
        key: "custom",
        title: customTitle.trim(),
        description: customDesc.trim() || undefined,
        severity: customSeverity,
        channel: customChannel,
        audience: customAudience,
        requiresHold: customHold,
        enabled: true,
        isPreset: false
      });
      setCustomTitle("");
      setCustomDesc("");
      setCustomOpen(false);
      onFeedback(t("Alerta personalizada agregada.", "Custom alert added."));
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "No se pudo agregar la alerta"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleRule(rule: SpaceAlertRuleDto) {
    setBusyId(rule.id);
    try {
      await apiClient.updateSpaceAlert(space.id, rule.id, {
        enabled: !rule.enabled
      });
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "No se pudo actualizar la alerta"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteRule(ruleId: string) {
    setBusyId(ruleId);
    try {
      await apiClient.deleteSpaceAlert(space.id, ruleId);
      onFeedback(t("Alerta eliminada.", "Alert deleted."));
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "No se pudo eliminar la alerta"
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleTriggerRule(rule: SpaceAlertRuleDto) {
    setBusyId(`trigger-${rule.id}`);
    try {
      const res = await apiClient.triggerSpaceAlert(space.id, rule.id, {
        mode,
        note: triggerNote.trim() || undefined,
        evidenceRecordId: selectedEvidenceId || undefined
      });
      setTriggerNote("");
      setSelectedEvidenceId("");
      if (mode === "SIMULATION") {
        onFeedback(
          t(
            `Simulacro "${rule.title}" ejecutado sin avisar a contactos (prueba verificable registrada).`,
            `Drill "${rule.title}" completed safely without alerting contacts.`
          )
        );
      } else {
        onFeedback(
          t(
            `Alerta "${rule.title}" enviada (${res.notifiedCount} destinatario(s) notificado(s)).`,
            `Alert "${rule.title}" dispatched (${res.notifiedCount} recipient(s) notified).`
          )
        );
      }
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Error al activar la alerta"
      );
    } finally {
      setBusyId(null);
    }
  }

  const showSetupCard =
    isAdmin && (isPostCreationWizard || alertRules.length === 0);

  return (
    <div className="space-y-4">
      {showSetupCard && unaddedPresets.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-teal-500/40 bg-gradient-to-b from-teal-950/40 to-slate-900 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                {isPostCreationWizard
                  ? t("Paso 2 · Configura tus alertas", "Step 2 · Configure alerts")
                  : t("Alertas recomendadas", "Recommended alerts")}
              </span>
              <h3 className="mt-0.5 text-sm font-bold text-white">
                {t(
                  `Alertas sugeridas para "${space.name}"`,
                  `Suggested alerts for "${space.name}"`
                )}
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-300">
                {t(
                  "Activa las que necesites en 1 toque. Podrás editarlas o agregar nuevas en cualquier momento.",
                  "Enable the ones you need in 1 tap. You can edit or add more anytime."
                )}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {unaddedPresets.map((preset) => {
              const checked = selectedPresetKeys.includes(preset.key);
              const sev = SEVERITY_STYLE[preset.severity];
              return (
                <label
                  key={preset.key}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                    checked
                      ? "border-teal-400/60 bg-slate-900"
                      : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePresetKey(preset.key)}
                    className="mt-0.5 accent-teal-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-white">
                        {locale === "en" ? preset.titleEn : preset.titleEs}
                      </span>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${sev.badge}`}
                      >
                        {locale === "en" ? sev.labelEn : sev.labelEs}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {locale === "en"
                        ? preset.descriptionEn
                        : preset.descriptionEs}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void handleActivateSelectedPresets()}
              className="flex-1 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {busyId === "presets"
                ? t("Guardando alertas...", "Saving alerts...")
                : t("Activar alertas seleccionadas", "Enable selected alerts")}
            </button>
            {isPostCreationWizard && onDismissWizard && (
              <button
                type="button"
                onClick={onDismissWizard}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                {t("Después", "Later")}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Disparador rápido de alertas del espacio */}
      {alertRules.some((r) => r.enabled) && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
                <Bell className="h-3.5 w-3.5 text-teal-400" />
                {t("Acciones rápidas del espacio", "Space quick alerts")}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === "SIMULATION"
                  ? t(
                      "Modo prueba: registra trazabilidad sin avisar a nadie.",
                      "Test mode: records verification without alerting anyone."
                    )
                  : t(
                      "Modo REAL: notifica a los destinatarios configurados.",
                      "REAL mode: notifies configured recipients immediately."
                    )}
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-950 p-1 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setMode("SIMULATION")}
                className={`rounded-lg px-2 py-1 ${
                  mode === "SIMULATION"
                    ? "bg-sky-600 text-white"
                    : "text-slate-400"
                }`}
              >
                {t("PRUEBA", "TEST")}
              </button>
              <button
                type="button"
                onClick={() => setMode("REAL")}
                className={`rounded-lg px-2 py-1 ${
                  mode === "REAL" ? "bg-rose-600 text-white" : "text-slate-400"
                }`}
              >
                REAL
              </button>
            </div>
          </div>

          {/* Nota breve + adjuntar evidencia E2EE opcional */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <input
              type="text"
              maxLength={240}
              value={triggerNote}
              onChange={(e) => setTriggerNote(e.target.value)}
              placeholder={t(
                "Nota opcional (ej. ubicación o detalle breve)...",
                "Optional note (e.g. location or brief detail)..."
              )}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
            />
            {evidences.length > 0 && (
              <div className="flex items-center gap-2">
                <FileLock2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <select
                  value={selectedEvidenceId}
                  onChange={(e) => setSelectedEvidenceId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-indigo-500"
                >
                  <option value="">
                    {t(
                      "Adjuntar sello de Bóveda Forense (opcional)",
                      "Attach Forensic Vault seal (optional)"
                    )}
                  </option>
                  {evidences.slice(0, 10).map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.evidenceType} ·{" "}
                      {new Date(ev.createdAt).toLocaleDateString()} ·{" "}
                      {ev.ciphertextHashSha256.slice(0, 10)}...
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {alertRules
              .filter((r) => r.enabled)
              .map((rule) => {
                const sev = SEVERITY_STYLE[rule.severity];
                const useHold = mode === "REAL" && rule.requiresHold;
                return (
                  <div
                    key={rule.id}
                    className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-white">
                            {rule.title}
                          </span>
                          <span
                            className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${sev.badge}`}
                          >
                            {locale === "en" ? sev.labelEn : sev.labelEs}
                          </span>
                        </div>
                        {rule.description && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {rule.description}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-400">
                        {rule.audience === "ADMINS_ONLY"
                          ? t("Solo Admins", "Admins only")
                          : t("Todo el espacio", "All members")}
                      </span>
                    </div>

                    <HoldToTriggerButton
                      requireHold={useHold}
                      disabled={busyId !== null}
                      onTrigger={() => void handleTriggerRule(rule)}
                      holdHint={t(
                        "Mantén presionado 2s para enviar",
                        "Hold 2s to send"
                      )}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                        mode === "SIMULATION"
                          ? "bg-sky-600 text-white hover:bg-sky-500"
                          : sev.button
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {rule.severity === "INFO" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : rule.severity === "CRITICAL" ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {busyId === `trigger-${rule.id}`
                          ? t("Enviando...", "Sending...")
                          : mode === "SIMULATION"
                            ? `${t("Probar:", "Test:")} ${rule.title}`
                            : rule.title}
                      </span>
                    </HoldToTriggerButton>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* Gestión de reglas (OWNER / ADMIN) */}
      {isAdmin && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t("Reglas de alerta configuradas", "Configured alert rules")} (
              {alertRules.length})
            </h3>
            <button
              type="button"
              onClick={() => setCustomOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/40 px-2.5 py-1 text-[11px] font-semibold text-teal-200 hover:bg-teal-900/50"
            >
              <Plus className="h-3 w-3" />
              {t("Nueva alerta", "New alert")}
            </button>
          </div>

          {customOpen && (
            <form
              onSubmit={(e) => void handleCreateCustomAlert(e)}
              className="space-y-2.5 rounded-xl border border-teal-500/30 bg-slate-950 p-3"
            >
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={t(
                  "Nombre de la alerta (ej. Portón abierto, Emergencia cancha)",
                  "Alert name (e.g. Gate open, Field emergency)"
                )}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
              />
              <input
                type="text"
                maxLength={240}
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder={t(
                  "Descripción breve o protocolo (opcional)",
                  "Brief description or protocol (optional)"
                )}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={customSeverity}
                  onChange={(e) =>
                    setCustomSeverity(e.target.value as AlertSeverity)
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="INFO">{t("Informativa", "Info")}</option>
                  <option value="URGENT">{t("Urgente", "Urgent")}</option>
                  <option value="CRITICAL">{t("Crítica", "Critical")}</option>
                </select>
                <select
                  value={customAudience}
                  onChange={(e) =>
                    setCustomAudience(e.target.value as AlertAudience)
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="ALL_MEMBERS">
                    {t("Todo el espacio", "All members")}
                  </option>
                  <option value="ADMINS_ONLY">
                    {t("Solo Admins", "Admins only")}
                  </option>
                </select>
              </div>
              {space.type === "PROTECTION" && (
                <select
                  value={customChannel}
                  onChange={(e) =>
                    setCustomChannel(e.target.value as AlertChannel)
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="WHATSAPP_AND_PUSH">WhatsApp + Push</option>
                  <option value="PUSH">Solo Push</option>
                </select>
              )}
              <label className="flex items-center gap-2 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={customHold}
                  onChange={(e) => setCustomHold(e.target.checked)}
                  className="accent-teal-500"
                />
                {t(
                  "Pedir mantener presionado 2s en modo REAL (evita toques accidentales)",
                  "Require 2s hold in REAL mode (prevents accidental taps)"
                )}
              </label>
              <button
                type="submit"
                disabled={busyId !== null}
                className="w-full rounded-lg bg-teal-600 py-2 text-xs font-bold text-white hover:bg-teal-500 disabled:opacity-50"
              >
                {busyId === "custom"
                  ? t("Guardando...", "Saving...")
                  : t("Guardar alerta", "Save alert")}
              </button>
            </form>
          )}

          {alertRules.length === 0 ? (
            <p className="text-[11px] text-slate-400">
              {t(
                "Aún no hay alertas activas en este espacio.",
                "No alerts configured in this space yet."
              )}
            </p>
          ) : (
            <div className="space-y-2">
              {alertRules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p
                      className={`truncate font-semibold ${
                        rule.enabled
                          ? "text-white"
                          : "text-slate-500 line-through"
                      }`}
                    >
                      {rule.title}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {rule.channel === "WHATSAPP_AND_PUSH"
                        ? "WhatsApp + Push"
                        : "Push"}{" "}
                      ·{" "}
                      {rule.requiresHold
                        ? t("Mantener 2s", "Hold 2s")
                        : t("1 toque", "1 tap")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleToggleRule(rule)}
                      title={
                        rule.enabled
                          ? t("Desactivar", "Disable")
                          : t("Activar", "Enable")
                      }
                      className={`rounded-lg border p-1.5 ${
                        rule.enabled
                          ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                          : "border-slate-700 bg-slate-900 text-slate-500"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDeleteRule(rule.id)}
                      title={t("Eliminar", "Delete")}
                      className="rounded-lg border border-rose-500/30 bg-rose-950/30 p-1.5 text-rose-300 hover:bg-rose-900/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
