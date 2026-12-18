"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  HeartPulse,
  Lock,
  MapPin,
  Play,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock
} from "lucide-react";
import {
  BLOOD_TYPES,
  GUARDIAN_DATA_KEYS,
  LOCATION_PIN_KINDS,
  SCHEDULE_PRIVACY_LEVELS,
  T3N_KV_KEYS,
  createDefaultGuardianPermissions,
  createRecommendedGuardianPermissions,
  type BloodType,
  type DispatchGuardianAlertResult,
  type ExecutionMode,
  type GuardianIncidentType,
  type GuardianReadableKey,
  type GuardianRecipient,
  type LocationPin,
  type LocationPinKind,
  type PermissionsGuardianValue,
  type ScheduleEventItem,
  type SchedulePrivacyLevel,
  type T3nKvStorageMode
} from "@cifrate/shared";
import { QuickExitBar } from "@/components/QuickExitBar";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import {
  clearEphemeralSession,
  isSandboxSession,
  saveSandboxSession
} from "@/lib/session";

type ActiveTab = "health" | "locations" | "schedule" | "guardian";

function splitCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toLocalDatetimeInput(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function GuardianVaultPage() {
  const router = useRouter();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<ActiveTab>("health");
  const [loading, setLoading] = useState(true);
  const [needsSession, setNeedsSession] = useState(false);
  const [startingSandbox, setStartingSandbox] = useState(false);
  const [sandboxMode, setSandboxMode] = useState(false);
  const [tourStep, setTourStep] = useState<1 | 2 | 3>(1);
  const [permissionToggledInTour, setPermissionToggledInTour] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [didT3n, setDidT3n] = useState<string>("");
  const [storageMode, setStorageMode] =
    useState<T3nKvStorageMode>("memory_fallback");
  const [policyConfigured, setPolicyConfigured] = useState(false);

  // 1. profile:health state
  const [bloodType, setBloodType] = useState<BloodType>("UNKNOWN");
  const [allergiesText, setAllergiesText] = useState("");
  const [medicationsText, setMedicationsText] = useState("");
  const [conditionsText, setConditionsText] = useState("");
  const [medicalContactName, setMedicalContactName] = useState("");
  const [medicalContactPhone, setMedicalContactPhone] = useState("");
  const [medicalContactInstitution, setMedicalContactInstitution] = useState("");
  const [healthNotes, setHealthNotes] = useState("");

  // 2. context:location_pins state
  const [pins, setPins] = useState<LocationPin[]>([]);
  const [newPinLabel, setNewPinLabel] = useState("");
  const [newPinKind, setNewPinKind] = useState<LocationPinKind>("SAFE_ZONE");
  const [newPinLat, setNewPinLat] = useState("-33.4489");
  const [newPinLng, setNewPinLng] = useState("-70.6693");
  const [newPinNotes, setNewPinNotes] = useState("");

  // 3. context:schedule state
  const [events, setEvents] = useState<ScheduleEventItem[]>([]);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventStart, setNewEventStart] = useState(() =>
    toLocalDatetimeInput()
  );
  const [newEventPrivacy, setNewEventPrivacy] =
    useState<SchedulePrivacyLevel>("EMERGENCY_VISIBLE");
  const [newEventLocation, setNewEventLocation] = useState("");

  // 4. permissions:guardian state
  const [permissions, setPermissions] = useState<PermissionsGuardianValue>(() =>
    createDefaultGuardianPermissions()
  );

  // 5. Guardian AI simulator state
  const [simIncidentType, setSimIncidentType] =
    useState<GuardianIncidentType>("PANIC_BUTTON");
  const [simMode, setSimMode] = useState<ExecutionMode>("SIMULATION");
  const [simSummary, setSimSummary] = useState(
    "Alerta de prueba en trayecto nocturno hacia casa"
  );
  const [simRecipients, setSimRecipients] = useState<GuardianRecipient[]>([
    "hospital",
    "police",
    "inner_circle"
  ]);
  const [simulationResult, setSimulationResult] =
    useState<DispatchGuardianAlertResult | null>(null);

  const loadVaultState = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsSession(false);
    try {
      const state = await apiClient.getGuardianVault();
      setDidT3n(state.didT3n);
      setStorageMode(state.storageMode);
      setPolicyConfigured(state.policyConfigured);
      setPermissions(state.permissions);
      const inSandbox =
        isSandboxSession() || state.didT3n.startsWith("did:t3n:sandbox_");
      setSandboxMode(inSandbox);

      if (state.profileHealth) {
        setBloodType(state.profileHealth.bloodType);
        setAllergiesText(state.profileHealth.allergies.join(", "));
        setMedicationsText(state.profileHealth.criticalMedications.join(", "));
        setConditionsText(state.profileHealth.relevantConditions.join(", "));
        setMedicalContactName(state.profileHealth.medicalContact?.name ?? "");
        setMedicalContactPhone(state.profileHealth.medicalContact?.phone ?? "");
        setMedicalContactInstitution(
          state.profileHealth.medicalContact?.institution ?? ""
        );
        setHealthNotes(state.profileHealth.notes ?? "");
      }

      if (state.locationPins) {
        setPins(state.locationPins.pins);
      }

      if (state.schedule) {
        setEvents(state.schedule.events);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando bóveda";
      if (/sesión|unauthorized|401|autenticación/i.test(msg)) {
        clearEphemeralSession();
        setNeedsSession(true);
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleStartSandbox() {
    setError(null);
    setStatusMessage(null);
    setStartingSandbox(true);
    try {
      const res = await apiClient.startGuardianSandbox();
      saveSandboxSession(res.didT3n, res.sessionToken);
      setSandboxMode(true);
      setTourStep(1);
      setPermissionToggledInTour(false);
      setSimulationResult(null);
      await loadVaultState();
      setStatusMessage(
        t(
          "Modo Demo / Sandbox activado con datos ficticios precargados en T3N KV Map.",
          "Demo / Sandbox Mode activated with sample data preloaded in T3N KV Map."
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error iniciando Modo Sandbox"
      );
    } finally {
      setStartingSandbox(false);
    }
  }

  useEffect(() => {
    void loadVaultState();
  }, [loadVaultState]);

  async function handleSaveHealth() {
    setError(null);
    setStatusMessage(null);
    setSavingKey(T3N_KV_KEYS.PROFILE_HEALTH);
    try {
      const hasContact =
        medicalContactName.trim().length > 0 &&
        medicalContactPhone.trim().length > 0;
      const res = await apiClient.saveGuardianKv({
        key: T3N_KV_KEYS.PROFILE_HEALTH,
        value: {
          bloodType,
          allergies: splitCommaList(allergiesText),
          criticalMedications: splitCommaList(medicationsText),
          relevantConditions: splitCommaList(conditionsText),
          medicalContact: hasContact
            ? {
                name: medicalContactName.trim(),
                phone: medicalContactPhone.trim(),
                ...(medicalContactInstitution.trim()
                  ? { institution: medicalContactInstitution.trim() }
                  : {})
              }
            : null,
          ...(healthNotes.trim() ? { notes: healthNotes.trim() } : {}),
          updatedAt: new Date().toISOString()
        }
      });
      setStorageMode(res.storageMode);
      setStatusMessage(
        t(
          "Ficha médica guardada en T3N KV Map (profile:health).",
          "Medical profile saved in T3N KV Map (profile:health)."
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando salud");
    } finally {
      setSavingKey(null);
    }
  }

  function handleAddPin() {
    setError(null);
    const lat = Number(newPinLat);
    const lng = Number(newPinLng);
    if (!newPinLabel.trim()) {
      setError(t("Ingresa una etiqueta para la ubicación.", "Enter a location label."));
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError(t("Coordenadas inválidas.", "Invalid coordinates."));
      return;
    }
    const pin: LocationPin = {
      id: `pin_${Date.now()}`,
      label: newPinLabel.trim(),
      kind: newPinKind,
      coordinates: { lat, lng },
      ...(newPinNotes.trim() ? { notes: newPinNotes.trim() } : {})
    };
    setPins((prev) => [...prev, pin]);
    setNewPinLabel("");
    setNewPinNotes("");
  }

  async function handleSaveLocations() {
    setError(null);
    setStatusMessage(null);
    setSavingKey(T3N_KV_KEYS.CONTEXT_LOCATION_PINS);
    try {
      const res = await apiClient.saveGuardianKv({
        key: T3N_KV_KEYS.CONTEXT_LOCATION_PINS,
        value: {
          pins,
          updatedAt: new Date().toISOString()
        }
      });
      setStorageMode(res.storageMode);
      setStatusMessage(
        t(
          `Ubicaciones guardadas en T3N KV Map (${pins.length} pines).`,
          `Locations saved in T3N KV Map (${pins.length} pins).`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando ubicaciones");
    } finally {
      setSavingKey(null);
    }
  }

  function handleAddEvent() {
    setError(null);
    if (!newEventTitle.trim()) {
      setError(t("Ingresa un título para el evento.", "Enter an event title."));
      return;
    }
    const parsedDate = new Date(newEventStart);
    if (Number.isNaN(parsedDate.getTime())) {
      setError(t("Fecha/hora inválida.", "Invalid date/time."));
      return;
    }
    const item: ScheduleEventItem = {
      id: `ev_${Date.now()}`,
      title: newEventTitle.trim(),
      startsAt: parsedDate.toISOString(),
      privacyLevel: newEventPrivacy,
      source: "MANUAL",
      ...(newEventLocation.trim()
        ? { locationLabel: newEventLocation.trim() }
        : {})
    };
    setEvents((prev) => [...prev, item]);
    setNewEventTitle("");
    setNewEventLocation("");
  }

  async function handleSaveSchedule() {
    setError(null);
    setStatusMessage(null);
    setSavingKey(T3N_KV_KEYS.CONTEXT_SCHEDULE);
    try {
      const res = await apiClient.saveGuardianKv({
        key: T3N_KV_KEYS.CONTEXT_SCHEDULE,
        value: {
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Santiago",
          events,
          updatedAt: new Date().toISOString()
        }
      });
      setStorageMode(res.storageMode);
      setStatusMessage(
        t(
          `Horarios sensibles guardados en T3N KV Map (${events.length} eventos).`,
          `Sensitive schedule saved in T3N KV Map (${events.length} events).`
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando horarios");
    } finally {
      setSavingKey(null);
    }
  }

  function togglePermission(
    group: "hospital" | "police" | "innerCircle",
    key: GuardianReadableKey
  ) {
    setPermissionToggledInTour(true);
    setPermissions((prev) => ({
      ...prev,
      [group]: {
        ...prev[group],
        [key]: !prev[group][key]
      },
      updatedAt: new Date().toISOString()
    }));
  }

  async function handleSavePermissions(override?: PermissionsGuardianValue) {
    setError(null);
    setStatusMessage(null);
    setSavingKey(T3N_KV_KEYS.PERMISSIONS_GUARDIAN);
    const payload: PermissionsGuardianValue = {
      ...(override ?? permissions),
      updatedAt: new Date().toISOString()
    };
    try {
      const res = await apiClient.saveGuardianKv({
        key: T3N_KV_KEYS.PERMISSIONS_GUARDIAN,
        value: payload
      });
      setPermissions(payload);
      setPolicyConfigured(true);
      setStorageMode(res.storageMode);
      setStatusMessage(
        t(
          "Permisos granulares guardados en T3N KV Map (permissions:guardian).",
          "Granular permissions saved in T3N KV Map (permissions:guardian)."
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando permisos");
    } finally {
      setSavingKey(null);
    }
  }

  function toggleSimRecipient(recipient: GuardianRecipient) {
    setSimRecipients((prev) =>
      prev.includes(recipient)
        ? prev.filter((r) => r !== recipient)
        : [...prev, recipient]
    );
  }

  async function handleSimulateAlert() {
    if (simRecipients.length === 0) {
      setError(
        t(
          "Selecciona al menos un destinatario para simular.",
          "Select at least one recipient to simulate."
        )
      );
      return;
    }
    setError(null);
    setStatusMessage(null);
    setSimulating(true);
    try {
      const res = await apiClient.simulateGuardianAlert({
        incident: {
          incidentType: simIncidentType,
          summary: simSummary.trim() || "Alerta de emergencia Guardian AI",
          mode: simMode,
          currentLocation: {
            lat: -33.442,
            lng: -70.654,
            label: "Ubicación actual (simulada)"
          },
          occurredAt: new Date().toISOString()
        },
        recipients: simRecipients
      });
      setSimulationResult(res);
      if (sandboxMode) {
        setTourStep(3);
      }
      setStatusMessage(
        t(
          `Simulación ejecutada (${res.dispatchId}) · ${res.auditLog.keysReadFromKv.length} llaves leídas, ${res.auditLog.keysDeniedByPolicy.length} bloqueadas.`,
          `Simulation completed (${res.dispatchId}) · ${res.auditLog.keysReadFromKv.length} keys read, ${res.auditLog.keysDeniedByPolicy.length} blocked.`
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error ejecutando simulación"
      );
    } finally {
      setSimulating(false);
    }
  }

  const keyLabels: Record<GuardianReadableKey, string> = {
    "profile:health": t("Salud", "Health"),
    "context:location_pins": t("Ubicaciones", "Locations"),
    "context:schedule": t("Horarios", "Schedule")
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/vault"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-white">
                {t("Bóveda Privada & Guardian AI", "Private Vault & Guardian AI")}
              </h1>
              <p className="text-[11px] text-slate-400">
                T3N KV Map ·{" "}
                <span className="font-mono text-teal-300">
                  {storageMode === "t3n_tee" ? "TEE LIVE" : "LOCAL FALLBACK"}
                </span>
              </p>
            </div>
          </div>

          <Link
            href="/vault/impact"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-slate-800"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            {t("Impacto", "Impact")}
          </Link>
        </div>

        {didT3n && !needsSession && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-[11px] text-slate-400">
            <div className="min-w-0 flex-1">
              <span className="mr-1.5 font-semibold text-slate-300">DID:</span>
              <span className="break-all font-mono text-slate-200">{didT3n}</span>
            </div>
            {sandboxMode ? (
              <span className="shrink-0 rounded-md border border-amber-400/40 bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                MODO DEMO
              </span>
            ) : (
              <button
                type="button"
                disabled={startingSandbox}
                onClick={() => void handleStartSandbox()}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-sky-500/40 bg-sky-950/50 px-2 py-1 text-[10px] font-semibold text-sky-300 hover:bg-sky-900/50"
              >
                <Sparkles className="h-3 w-3" />
                {t("Modo Demo", "Demo Mode")}
              </button>
            )}
          </div>
        )}

        {sandboxMode && !needsSession && (
          <section className="space-y-2.5 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-950/35 to-slate-900 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-200">
                <Sparkles className="h-4 w-4 text-amber-300" />
                {t(
                  "Recorrido Guiado · Modo Sandbox (3 pasos)",
                  "Guided Walkthrough · Sandbox Mode (3 steps)"
                )}
              </div>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                {tourStep}/3
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setTourStep(1);
                  setActiveTab("health");
                }}
                className={`rounded-lg border px-2 py-1.5 text-center transition ${
                  tourStep === 1
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                    : "border-slate-800 bg-slate-950/70 text-slate-400"
                }`}
              >
                1. {t("Datos Demo", "Demo Data")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTourStep(2);
                  setActiveTab("guardian");
                }}
                className={`rounded-lg border px-2 py-1.5 text-center transition ${
                  tourStep === 2
                    ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                    : "border-slate-800 bg-slate-950/70 text-slate-400"
                }`}
              >
                2. {t("Permisos + AI", "Permissions + AI")}
              </button>
              <button
                type="button"
                onClick={() => setTourStep(3)}
                className={`rounded-lg border px-2 py-1.5 text-center transition ${
                  tourStep === 3
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                    : "border-slate-800 bg-slate-950/70 text-slate-400"
                }`}
              >
                3. {t("Ver Impacto", "See Impact")}
              </button>
            </div>

            {tourStep === 1 && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-[11px] text-slate-300">
                <p>
                  {t(
                    "Precargamos datos ficticios en tu bóveda aislada (Salud O-, 2 ubicaciones seguras y 3 horarios con distintos niveles de privacidad). Ningún dato real fue solicitado.",
                    "We preloaded realistic sample data in your isolated vault (Blood type O-, 2 safe locations, and 3 schedule events with privacy levels). No real data required."
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab("health")}
                      className="rounded-md bg-slate-800 px-2 py-1 text-[10px] font-semibold text-teal-300 hover:bg-slate-700"
                    >
                      {t("Ver Salud", "View Health")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("locations")}
                      className="rounded-md bg-slate-800 px-2 py-1 text-[10px] font-semibold text-teal-300 hover:bg-slate-700"
                    >
                      {t("Ver Lugares", "View Places")}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTourStep(2);
                      setActiveTab("guardian");
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                  >
                    {t("Paso 2: Permisos Guardian →", "Step 2: Guardian Permissions →")}
                  </button>
                </div>
              </div>
            )}

            {tourStep === 2 && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-[11px] text-slate-300">
                <p>
                  {t(
                    "Activa o desactiva al menos un permiso granular abajo (ej. quita Salud a Policía o activa Horarios), guarda si modificaste toggles, y presiona «Simular Alerta de Guardian AI» para ver los 3 payloads diferenciados.",
                    "Toggle at least one granular permission below, save if changed, and click «Simulate Guardian AI Alert» to inspect the 3 differentiated payloads."
                  )}
                </p>
                <div className="flex items-center justify-between text-[10px]">
                  <span
                    className={
                      permissionToggledInTour
                        ? "font-semibold text-emerald-300"
                        : "text-slate-400"
                    }
                  >
                    {permissionToggledInTour
                      ? t("✓ Permiso ajustado — ahora simula la alerta", "✓ Permission adjusted — now simulate alert")
                      : t("Tip: prueba tocar cualquier toggle en la pestaña Guardian", "Tip: try toggling any permission in the Guardian tab")}
                  </span>
                  {activeTab !== "guardian" && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("guardian")}
                      className="rounded-md bg-sky-600 px-2 py-1 font-semibold text-white"
                    >
                      {t("Ir a Guardian", "Go to Guardian")}
                    </button>
                  )}
                </div>
              </div>
            )}

            {tourStep === 3 && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-[11px] text-emerald-100">
                <p>
                  {t(
                    "¡Listo! Tu sesión Sandbox, tus registros en el T3N KV Map y tu simulación del Guardian AI ya quedaron registrados en las métricas auditables (sin exponer datos sensibles).",
                    "Done! Your Sandbox session, T3N KV Map records, and Guardian AI simulation are now recorded in the auditable metrics (zero plaintext exposed)."
                  )}
                </p>
                <Link
                  href="/vault/impact"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <BarChart3 className="h-4 w-4" />
                  {t(
                    "Ver mi prueba registrada en /vault/impact/ →",
                    "View my recorded test in /vault/impact/ →"
                  )}
                </Link>
              </div>
            )}
          </section>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("health")}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
              activeTab === "health"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5" />
            {t("Salud", "Health")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("locations")}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
              activeTab === "locations"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            {t("Lugares", "Places")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
              activeTab === "schedule"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            {t("Horarios", "Schedule")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("guardian")}
            className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
              activeTab === "guardian"
                ? "bg-sky-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Guardian
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-xs text-slate-400">
            {t("Cargando llaves del T3N KV Map...", "Loading T3N KV Map keys...")}
          </div>
        ) : needsSession ? (
          <section className="space-y-3 rounded-2xl border border-sky-500/30 bg-slate-900 p-5 text-center text-xs">
            <Sparkles className="mx-auto h-7 w-7 text-sky-400" />
            <h2 className="text-sm font-bold text-white">
              {t(
                "Prueba el Guardian AI en 1 clic (Modo Sandbox)",
                "Try Guardian AI in 1 Click (Sandbox Mode)"
              )}
            </h2>
            <p className="text-slate-400">
              {t(
                "Inicia una sesión aislada con un did:t3n de demostración y datos ficticios precargados — sin subir información real.",
                "Launch an isolated session with a demo did:t3n and realistic sample data — no real info required."
              )}
            </p>
            <button
              type="button"
              disabled={startingSandbox}
              onClick={() => void handleStartSandbox()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-3 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {startingSandbox
                ? t("Creando sesión Sandbox...", "Creating Sandbox session...")
                : t("Probar Modo Demo / Sandbox", "Try Demo / Sandbox Mode")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="text-[11px] font-semibold text-slate-400 underline hover:text-slate-200"
            >
              {t("O volver al inicio para usar tu cuenta real", "Or go home to sign in with your real account")}
            </button>
          </section>
        ) : (
          <>
            {/* TAB 1: SALUD */}
            {activeTab === "health" && (
              <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {t("Ficha Médica Privada", "Private Medical Profile")}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {t(
                      "Guardada bajo profile:health. Solo se comparte si autorizas al destinatario.",
                      "Stored under profile:health. Only shared if you authorize the recipient."
                    )}
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-slate-300">
                    {t("Grupo sanguíneo", "Blood type")}
                  </span>
                  <select
                    value={bloodType}
                    onChange={(e) => setBloodType(e.target.value as BloodType)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {BLOOD_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">
                    {t("Alergias (separadas por coma)", "Allergies (comma separated)")}
                  </span>
                  <input
                    type="text"
                    value={allergiesText}
                    onChange={(e) => setAllergiesText(e.target.value)}
                    placeholder="Penicilina, Látex"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">
                    {t(
                      "Medicamentos críticos (separados por coma)",
                      "Critical medications (comma separated)"
                    )}
                  </span>
                  <input
                    type="text"
                    value={medicationsText}
                    onChange={(e) => setMedicationsText(e.target.value)}
                    placeholder="Epinefrina, Insulina"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">
                    {t(
                      "Condiciones relevantes (separadas por coma)",
                      "Relevant conditions (comma separated)"
                    )}
                  </span>
                  <input
                    type="text"
                    value={conditionsText}
                    onChange={(e) => setConditionsText(e.target.value)}
                    placeholder="Asma moderada, Epilepsia"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-slate-300">
                      {t("Contacto médico", "Medical contact")}
                    </span>
                    <input
                      type="text"
                      value={medicalContactName}
                      onChange={(e) => setMedicalContactName(e.target.value)}
                      placeholder="Dra. Camila Soto"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300">
                      {t("Teléfono médico", "Medical phone")}
                    </span>
                    <input
                      type="text"
                      value={medicalContactPhone}
                      onChange={(e) => setMedicalContactPhone(e.target.value)}
                      placeholder="+56987654321"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-slate-300">
                    {t("Institución / Notas opcionales", "Institution / Optional notes")}
                  </span>
                  <input
                    type="text"
                    value={medicalContactInstitution}
                    onChange={(e) =>
                      setMedicalContactInstitution(e.target.value)
                    }
                    placeholder="Hospital Clínico UC"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </label>

                <textarea
                  rows={2}
                  value={healthNotes}
                  onChange={(e) => setHealthNotes(e.target.value)}
                  placeholder={t(
                    "Indicaciones adicionales para paramédicos...",
                    "Additional notes for paramedics..."
                  )}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />

                <button
                  type="button"
                  disabled={savingKey !== null}
                  onClick={() => void handleSaveHealth()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingKey === T3N_KV_KEYS.PROFILE_HEALTH
                    ? t("Guardando...", "Saving...")
                    : t("Guardar profile:health", "Save profile:health")}
                </button>
              </section>
            )}

            {/* TAB 2: UBICACIONES */}
            {activeTab === "locations" && (
              <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {t("Ubicaciones Seguras y Frecuentes", "Safe & Frequent Locations")}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {t(
                      "Guardadas bajo context:location_pins (base para integración con mapas).",
                      "Stored under context:location_pins (foundation for maps integration)."
                    )}
                  </p>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newPinLabel}
                      onChange={(e) => setNewPinLabel(e.target.value)}
                      placeholder={t("Ej. Casa, Comisaría", "e.g. Home, Police")}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                    <select
                      value={newPinKind}
                      onChange={(e) =>
                        setNewPinKind(e.target.value as LocationPinKind)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      {LOCATION_PIN_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {kind}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.0001"
                      value={newPinLat}
                      onChange={(e) => setNewPinLat(e.target.value)}
                      placeholder="Latitud"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="number"
                      step="0.0001"
                      value={newPinLng}
                      onChange={(e) => setNewPinLng(e.target.value)}
                      placeholder="Longitud"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={newPinNotes}
                    onChange={(e) => setNewPinNotes(e.target.value)}
                    placeholder={t("Notas opcionales (ej. Conserjería 24/7)", "Optional notes")}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddPin}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/50 px-3 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-900/50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("Agregar ubicación", "Add location")}
                  </button>
                </div>

                {pins.length === 0 ? (
                  <p className="text-center text-[11px] text-slate-500">
                    {t("Aún no tienes ubicaciones agregadas.", "No locations added yet.")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pins.map((pin) => (
                      <div
                        key={pin.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {pin.label}{" "}
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-teal-300">
                              {pin.kind ?? "OTHER"}
                            </span>
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {pin.coordinates.lat.toFixed(4)},{" "}
                            {pin.coordinates.lng.toFixed(4)}
                            {pin.notes ? ` · ${pin.notes}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPins((prev) => prev.filter((p) => p.id !== pin.id))
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                          aria-label="Eliminar ubicación"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={savingKey !== null}
                  onClick={() => void handleSaveLocations()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingKey === T3N_KV_KEYS.CONTEXT_LOCATION_PINS
                    ? t("Guardando...", "Saving...")
                    : t("Guardar context:location_pins", "Save context:location_pins")}
                </button>
              </section>
            )}

            {/* TAB 3: HORARIOS */}
            {activeTab === "schedule" && (
              <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {t("Horarios y Eventos Sensibles", "Sensitive Schedule & Events")}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {t(
                      "Guardados bajo context:schedule. Los eventos PRIVATE nunca salen en alertas.",
                      "Stored under context:schedule. PRIVATE events never leave in alerts."
                    )}
                  </p>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <input
                    type="text"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    placeholder={t("Ej. Trayecto nocturno a casa", "e.g. Late night commute")}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="datetime-local"
                      value={newEventStart}
                      onChange={(e) => setNewEventStart(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                    />
                    <select
                      value={newEventPrivacy}
                      onChange={(e) =>
                        setNewEventPrivacy(
                          e.target.value as SchedulePrivacyLevel
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-white"
                    >
                      {SCHEDULE_PRIVACY_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={newEventLocation}
                    onChange={(e) => setNewEventLocation(e.target.value)}
                    placeholder={t("Lugar opcional (ej. Metro Baquedano)", "Optional place")}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddEvent}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-950/50 px-3 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-900/50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("Agregar evento", "Add event")}
                  </button>
                </div>

                {events.length === 0 ? (
                  <p className="text-center text-[11px] text-slate-500">
                    {t("Aún no tienes eventos cargados.", "No schedule events yet.")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {ev.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                            <span>
                              {new Date(ev.startsAt).toLocaleString()}
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">
                              {ev.privacyLevel}
                            </span>
                            {ev.locationLabel && <span>· {ev.locationLabel}</span>}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEvents((prev) =>
                              prev.filter((item) => item.id !== ev.id)
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                          aria-label="Eliminar evento"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={savingKey !== null}
                  onClick={() => void handleSaveSchedule()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingKey === T3N_KV_KEYS.CONTEXT_SCHEDULE
                    ? t("Guardando...", "Saving...")
                    : t("Guardar context:schedule", "Save context:schedule")}
                </button>
              </section>
            )}

            {/* TAB 4: PERMISOS GRANULARES + SIMULADOR GUARDIAN AI */}
            {activeTab === "guardian" && (
              <div className="space-y-4">
                <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        {t("Permisos Granulares del Guardian AI", "Guardian AI Granular Permissions")}
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        {policyConfigured
                          ? t(
                              "Política permissions:guardian activa. Solo se leen llaves autorizadas.",
                              "permissions:guardian policy active. Only authorized keys are read."
                            )
                          : t(
                              "Sin política guardada (modo fail-closed: nada se comparte aún).",
                              "No policy saved yet (fail-closed mode: nothing is shared)."
                            )}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingKey !== null}
                      onClick={() =>
                        void handleSavePermissions(
                          createRecommendedGuardianPermissions()
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2 py-1.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-900/50"
                    >
                      <Sparkles className="h-3 w-3" />
                      {t("Preset seguro", "Safe preset")}
                    </button>
                  </div>

                  {(
                    [
                      {
                        group: "hospital",
                        title: t("Hospital / Salud", "Hospital / Medical"),
                        accent: "text-rose-300"
                      },
                      {
                        group: "police",
                        title: t("Policía / Carabineros", "Police / Authorities"),
                        accent: "text-amber-300"
                      },
                      {
                        group: "innerCircle",
                        title: t("Inner Circle / Spaces", "Inner Circle / Spaces"),
                        accent: "text-teal-300"
                      }
                    ] as const
                  ).map(({ group, title, accent }) => (
                    <div
                      key={group}
                      className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3"
                    >
                      <div className={`text-xs font-semibold ${accent}`}>
                        {title}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {GUARDIAN_DATA_KEYS.map((key) => {
                          const enabled = permissions[group][key];
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => togglePermission(group, key)}
                              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                                enabled
                                  ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-200"
                                  : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                              }`}
                            >
                              {enabled ? (
                                <Unlock className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Lock className="h-3 w-3 text-slate-500" />
                              )}
                              {keyLabels[key]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={savingKey !== null}
                    onClick={() => void handleSavePermissions()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {savingKey === T3N_KV_KEYS.PERMISSIONS_GUARDIAN
                      ? t("Guardando...", "Saving...")
                      : t("Guardar permissions:guardian", "Save permissions:guardian")}
                  </button>
                </section>

                {/* SIMULADOR GUARDIAN AI */}
                <section className="space-y-3 rounded-2xl border border-sky-500/30 bg-slate-900 p-4 text-xs">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      {t("Simular Alerta de Guardian AI", "Simulate Guardian AI Alert")}
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      {t(
                        "Ejecuta dispatchGuardianAlert y muestra exactamente qué payload recibe cada destinatario y qué llaves se bloquearon.",
                        "Runs dispatchGuardianAlert and shows exact per-recipient payloads and blocked keys."
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={simIncidentType}
                      onChange={(e) =>
                        setSimIncidentType(
                          e.target.value as GuardianIncidentType
                        )
                      }
                      className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-[11px] text-white"
                    >
                      <option value="PANIC_BUTTON">PANIC_BUTTON</option>
                      <option value="MEDICAL_EMERGENCY">MEDICAL_EMERGENCY</option>
                      <option value="JOURNEY_TIMEOUT">JOURNEY_TIMEOUT</option>
                      <option value="DURESS_PIN">DURESS_PIN</option>
                      <option value="COMMUNITY_ALERT">COMMUNITY_ALERT</option>
                    </select>
                    <select
                      value={simMode}
                      onChange={(e) =>
                        setSimMode(e.target.value as ExecutionMode)
                      }
                      className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-[11px] text-white"
                    >
                      <option value="SIMULATION">SIMULATION</option>
                      <option value="REAL">REAL</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    value={simSummary}
                    onChange={(e) => setSimSummary(e.target.value)}
                    placeholder={t("Resumen del incidente...", "Incident summary...")}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: "hospital", label: "Hospital" },
                        { id: "police", label: t("Policía", "Police") },
                        { id: "inner_circle", label: "Inner Circle" }
                      ] as const
                    ).map((item) => {
                      const active = simRecipients.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleSimRecipient(item.id)}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            active
                              ? "border-sky-400/60 bg-sky-950/60 text-sky-200"
                              : "border-slate-800 bg-slate-950 text-slate-400"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={simulating}
                    onClick={() => void handleSimulateAlert()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    {simulating
                      ? t("Evaluando permisos en KV Map...", "Evaluating KV Map permissions...")
                      : t("Simular Alerta de Guardian AI", "Simulate Guardian AI Alert")}
                  </button>

                  {simulationResult && (
                    <div className="space-y-3 border-t border-slate-800 pt-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px]">
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Dispatch ID</span>
                          <span className="font-mono text-sky-300">
                            {simulationResult.dispatchId}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {simulationResult.auditLog.keysReadFromKv.map((k) => (
                            <span
                              key={k}
                              className="rounded bg-emerald-950/70 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                            >
                              READ: {k}
                            </span>
                          ))}
                          {simulationResult.auditLog.keysDeniedByPolicy.map(
                            (k) => (
                              <span
                                key={k}
                                className="rounded bg-rose-950/70 px-1.5 py-0.5 font-mono text-[10px] text-rose-300"
                              >
                                BLOCKED: {k}
                              </span>
                            )
                          )}
                        </div>
                      </div>

                      {simulationResult.auditLog.recipientAudits.map((audit) => {
                        const payload =
                          simulationResult.payloads[audit.recipient];
                        return (
                          <div
                            key={audit.recipient}
                            className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase text-white">
                                {audit.recipient}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {audit.keysShared.length}{" "}
                                {t("compartidas", "shared")} ·{" "}
                                {audit.keysBlocked.length}{" "}
                                {t("bloqueadas", "blocked")}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {audit.keysShared.map((k) => (
                                <span
                                  key={k}
                                  className="rounded bg-emerald-950/70 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                                >
                                  ✓ {k}
                                </span>
                              ))}
                              {audit.keysBlocked.map((k) => (
                                <span
                                  key={k}
                                  className="rounded bg-rose-950/70 px-1.5 py-0.5 font-mono text-[10px] text-rose-300"
                                >
                                  ✕ {k}
                                </span>
                              ))}
                            </div>

                            <pre className="max-h-48 overflow-auto rounded-lg bg-slate-900 p-2 font-mono text-[10px] text-slate-300">
                              {JSON.stringify(payload, null, 2)}
                            </pre>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      <VaultNav />
    </div>
  );
}
