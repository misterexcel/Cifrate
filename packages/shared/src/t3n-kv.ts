import type { ExecutionMode } from "./types.js";

/**
 * Llaves JSON estructuradas del T3N KV Map asociadas a un `did:t3n`.
 */
export const T3N_KV_KEYS = {
  PROFILE_HEALTH: "profile:health",
  CONTEXT_LOCATION_PINS: "context:location_pins",
  CONTEXT_SCHEDULE: "context:schedule",
  PERMISSIONS_GUARDIAN: "permissions:guardian"
} as const;

export type T3nKvKey = (typeof T3N_KV_KEYS)[keyof typeof T3N_KV_KEYS];

/**
 * Llaves de datos privados que el Guardian AI puede leer bajo autorización explícita.
 * (`permissions:guardian` es la política de control y siempre se lee para evaluar permisos).
 */
export const GUARDIAN_DATA_KEYS = [
  T3N_KV_KEYS.PROFILE_HEALTH,
  T3N_KV_KEYS.CONTEXT_LOCATION_PINS,
  T3N_KV_KEYS.CONTEXT_SCHEDULE
] as const;

export type GuardianReadableKey = (typeof GUARDIAN_DATA_KEYS)[number];

export type BloodType =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-"
  | "UNKNOWN";

export interface MedicalContact {
  name: string;
  phone: string;
  relation?: string;
  institution?: string;
}

/**
 * `profile:health` — Ficha médica privada en T3N KV Map.
 */
export interface ProfileHealthValue {
  bloodType: BloodType;
  allergies: string[];
  criticalMedications: string[];
  relevantConditions: string[];
  medicalContact?: MedicalContact | null;
  notes?: string;
  updatedAt: string;
}

export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export type LocationPinKind = "SAFE_ZONE" | "HOME" | "WORK" | "FREQUENT" | "OTHER";

export interface LocationPin {
  id: string;
  label: string;
  kind?: LocationPinKind;
  coordinates: GeoCoordinates;
  address?: string;
  notes?: string;
}

/**
 * `context:location_pins` — Ubicaciones seguras/frecuentes (base para futura integración con mapas).
 */
export interface ContextLocationPinsValue {
  pins: LocationPin[];
  updatedAt: string;
}

export type SchedulePrivacyLevel = "PRIVATE" | "TRUSTED_ONLY" | "EMERGENCY_VISIBLE";

export interface ScheduleEventItem {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  privacyLevel: SchedulePrivacyLevel;
  locationLabel?: string;
  source?: "MANUAL" | "ICS_IMPORT" | "CALENDAR_SYNC";
  notes?: string;
}

/**
 * `context:schedule` — Eventos y horarios sensibles (base para futura integración con calendario / .ics).
 */
export interface ContextScheduleValue {
  timezone?: string;
  events: ScheduleEventItem[];
  updatedAt: string;
}

/**
 * Flags granulares por llave legible para un destinatario del Guardian AI.
 */
export interface GuardianRecipientKeyFlags {
  "profile:health": boolean;
  "context:location_pins": boolean;
  "context:schedule": boolean;
}

/**
 * `permissions:guardian` — Política granular de lectura/compartición por destinatario.
 */
export interface PermissionsGuardianValue {
  police: GuardianRecipientKeyFlags;
  hospital: GuardianRecipientKeyFlags;
  innerCircle: GuardianRecipientKeyFlags;
  updatedAt: string;
}

/**
 * Mapa tipado de llave T3N KV -> esquema JSON correspondiente.
 */
export interface T3nKvValueMap {
  "profile:health": ProfileHealthValue;
  "context:location_pins": ContextLocationPinsValue;
  "context:schedule": ContextScheduleValue;
  "permissions:guardian": PermissionsGuardianValue;
}

export type T3nKvStorageMode = "t3n_tee" | "memory_fallback";

export interface T3nKvValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
}

export type GuardianRecipient = "police" | "hospital" | "inner_circle";

export type GuardianIncidentType =
  | "PANIC_BUTTON"
  | "MEDICAL_EMERGENCY"
  | "JOURNEY_TIMEOUT"
  | "DURESS_PIN"
  | "COMMUNITY_ALERT"
  | "CUSTOM";

export interface GuardianIncidentContext {
  incidentType: GuardianIncidentType;
  summary: string;
  mode: ExecutionMode;
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  userAlias?: string;
  currentLocation?: GeoCoordinates & { label?: string };
  occurredAt?: string;
}

export interface HospitalAlertPayload {
  recipient: "hospital";
  didT3n: string;
  incidentType: GuardianIncidentType;
  mode: ExecutionMode;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  occurredAt: string;
  summary: string;
  medicalProfile: ProfileHealthValue | null;
  relevantLocation: {
    current: (GeoCoordinates & { label?: string }) | null;
    savedPins: LocationPin[];
  };
  scheduleContext?: ScheduleEventItem[];
  sharedKeys: GuardianReadableKey[];
}

export interface PoliceAlertPayload {
  recipient: "police";
  didT3n: string;
  userAlias?: string;
  incidentType: GuardianIncidentType;
  mode: ExecutionMode;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  occurredAt: string;
  incidentSummary: string;
  location: {
    current: (GeoCoordinates & { label?: string }) | null;
    savedPins: LocationPin[];
  };
  scheduleContext?: ScheduleEventItem[];
  /** Solo se incluye si el usuario autorizó explícitamente `profile:health` para policía. */
  authorizedMedicalProfile?: ProfileHealthValue;
  sharedKeys: GuardianReadableKey[];
}

export interface InnerCircleAlertPayload {
  recipient: "inner_circle";
  didT3n: string;
  userAlias?: string;
  alertStatus: "ACTIVE_EMERGENCY" | "SIMULATION_DRILL";
  incidentType: GuardianIncidentType;
  mode: ExecutionMode;
  occurredAt: string;
  summary: string;
  location: {
    current: (GeoCoordinates & { label?: string }) | null;
    savedPins: LocationPin[];
  };
  scheduleContext?: ScheduleEventItem[];
  /** Solo se incluye si el usuario autorizó explícitamente `profile:health` para innerCircle. */
  authorizedMedicalProfile?: ProfileHealthValue;
  sharedKeys: GuardianReadableKey[];
}

export interface GuardianRecipientPayloads {
  hospital?: HospitalAlertPayload;
  police?: PoliceAlertPayload;
  inner_circle?: InnerCircleAlertPayload;
}

export interface GuardianRecipientAuditEntry {
  recipient: GuardianRecipient;
  permissionGroup: "police" | "hospital" | "innerCircle";
  keysAuthorized: GuardianReadableKey[];
  keysShared: GuardianReadableKey[];
  keysBlocked: GuardianReadableKey[];
  payloadGenerated: boolean;
}

/**
 * Registro estructurado de auditoría para reflejar en `/vault/impact/`.
 */
export interface GuardianDispatchAuditLog {
  dispatchId: string;
  didT3n: string;
  incidentType: GuardianIncidentType;
  mode: ExecutionMode;
  storageMode: T3nKvStorageMode;
  timestamp: string;
  requestedRecipients: GuardianRecipient[];
  policyFound: boolean;
  keysEvaluated: GuardianReadableKey[];
  keysReadFromKv: GuardianReadableKey[];
  keysDeniedByPolicy: GuardianReadableKey[];
  recipientAudits: GuardianRecipientAuditEntry[];
}

export interface DispatchGuardianAlertResult {
  dispatchId: string;
  didT3n: string;
  timestamp: string;
  storageMode: T3nKvStorageMode;
  payloads: GuardianRecipientPayloads;
  auditLog: GuardianDispatchAuditLog;
}

export interface T3nKvCountsByType {
  "profile:health": number;
  "context:location_pins": number;
  "context:schedule": number;
  "permissions:guardian": number;
  total: number;
}

export interface GuardianVaultStateResponse {
  didT3n: string;
  storageMode: T3nKvStorageMode;
  profileHealth: ProfileHealthValue | null;
  locationPins: ContextLocationPinsValue | null;
  schedule: ContextScheduleValue | null;
  permissions: PermissionsGuardianValue;
  policyConfigured: boolean;
}

export interface SaveGuardianKvRequest {
  key: T3nKvKey;
  value: unknown;
}

export interface SaveGuardianKvResponse {
  ok: true;
  key: T3nKvKey;
  storageMode: T3nKvStorageMode;
  savedAt: string;
}

export interface SimulateGuardianAlertRequest {
  incident: GuardianIncidentContext;
  recipients: GuardianRecipient[];
}

export interface StartGuardianSandboxResponse {
  didT3n: string;
  aliasPublic: string;
  sessionToken: string;
  isSandbox: true;
  storageMode: T3nKvStorageMode;
  seededKeys: T3nKvKey[];
  createdAt: string;
}

export interface GuardianMetricsSnapshot {
  storageMode: T3nKvStorageMode;
  sandboxSessionsCount: number;
  kvRecordsCount: T3nKvCountsByType;
  guardianDispatchesCount: number;
  totalKeysRead: number;
  totalKeysBlocked: number;
  byRecipient: Record<GuardianRecipient, number>;
  recentAuditLogs: GuardianDispatchAuditLog[];
}

export const BLOOD_TYPES: readonly BloodType[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
  "UNKNOWN"
];

export const SCHEDULE_PRIVACY_LEVELS: readonly SchedulePrivacyLevel[] = [
  "PRIVATE",
  "TRUSTED_ONLY",
  "EMERGENCY_VISIBLE"
];

export const LOCATION_PIN_KINDS: readonly LocationPinKind[] = [
  "SAFE_ZONE",
  "HOME",
  "WORK",
  "FREQUENT",
  "OTHER"
];

/**
 * Política fail-closed por defecto: si el usuario no ha configurado `permissions:guardian`,
 * ninguna llave privada se lee ni se comparte.
 */
export function createDefaultGuardianPermissions(
  nowIso: string = new Date().toISOString()
): PermissionsGuardianValue {
  return {
    police: {
      "profile:health": false,
      "context:location_pins": false,
      "context:schedule": false
    },
    hospital: {
      "profile:health": false,
      "context:location_pins": false,
      "context:schedule": false
    },
    innerCircle: {
      "profile:health": false,
      "context:location_pins": false,
      "context:schedule": false
    },
    updatedAt: nowIso
  };
}

/**
 * Preset recomendado para que la UI (Prompt 2) ofrezca una configuración inicial segura:
 * - Hospital: ficha médica + ubicaciones.
 * - Policía: ubicaciones (sin datos médicos).
 * - Inner Circle / Spaces: ubicaciones (sin datos médicos).
 */
export function createRecommendedGuardianPermissions(
  nowIso: string = new Date().toISOString()
): PermissionsGuardianValue {
  return {
    police: {
      "profile:health": false,
      "context:location_pins": true,
      "context:schedule": false
    },
    hospital: {
      "profile:health": true,
      "context:location_pins": true,
      "context:schedule": false
    },
    innerCircle: {
      "profile:health": false,
      "context:location_pins": true,
      "context:schedule": false
    },
    updatedAt: nowIso
  };
}

export function isValidDidT3n(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^did:t3n:[a-zA-Z0-9._:-]{6,128}$/.test(value.trim())
  );
}

export function isT3nKvKey(value: unknown): value is T3nKvKey {
  return (
    value === T3N_KV_KEYS.PROFILE_HEALTH ||
    value === T3N_KV_KEYS.CONTEXT_LOCATION_PINS ||
    value === T3N_KV_KEYS.CONTEXT_SCHEDULE ||
    value === T3N_KV_KEYS.PERMISSIONS_GUARDIAN
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function validateCoordinates(
  value: unknown,
  path: string,
  errors: string[]
): boolean {
  if (!isPlainRecord(value)) {
    errors.push(`${path} debe ser un objeto de coordenadas`);
    return false;
  }
  const lat = value.lat;
  const lng = value.lng;
  let valid = true;
  if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.push(`${path}.lat debe ser un número entre -90 y 90`);
    valid = false;
  }
  if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    errors.push(`${path}.lng debe ser un número entre -180 y 180`);
    valid = false;
  }
  if (
    value.accuracyMeters !== undefined &&
    (typeof value.accuracyMeters !== "number" ||
      !Number.isFinite(value.accuracyMeters) ||
      value.accuracyMeters < 0)
  ) {
    errors.push(`${path}.accuracyMeters debe ser un número >= 0`);
    valid = false;
  }
  return valid;
}

function validateRecipientKeyFlags(
  value: unknown,
  path: string,
  errors: string[]
): boolean {
  if (!isPlainRecord(value)) {
    errors.push(`${path} debe ser un objeto con flags booleanos`);
    return false;
  }
  let valid = true;
  for (const key of GUARDIAN_DATA_KEYS) {
    if (typeof value[key] !== "boolean") {
      errors.push(`${path}["${key}"] debe ser booleano`);
      valid = false;
    }
  }
  return valid;
}

export function validateT3nKvValue<K extends T3nKvKey>(
  key: K,
  value: unknown
): T3nKvValidationResult<T3nKvValueMap[K]> {
  const errors: string[] = [];

  if (!isPlainRecord(value)) {
    return { ok: false, errors: [`Valor para "${key}" debe ser un objeto JSON`] };
  }

  if (key === T3N_KV_KEYS.PROFILE_HEALTH) {
    if (
      typeof value.bloodType !== "string" ||
      !BLOOD_TYPES.includes(value.bloodType as BloodType)
    ) {
      errors.push(`bloodType inválido (permitidos: ${BLOOD_TYPES.join(", ")})`);
    }
    if (!isStringArray(value.allergies)) {
      errors.push("allergies debe ser un arreglo de strings");
    }
    if (!isStringArray(value.criticalMedications)) {
      errors.push("criticalMedications debe ser un arreglo de strings");
    }
    if (!isStringArray(value.relevantConditions)) {
      errors.push("relevantConditions debe ser un arreglo de strings");
    }
    if (value.medicalContact !== undefined && value.medicalContact !== null) {
      if (!isPlainRecord(value.medicalContact)) {
        errors.push("medicalContact debe ser un objeto o null");
      } else {
        if (!isNonEmptyString(value.medicalContact.name)) {
          errors.push("medicalContact.name es obligatorio");
        }
        if (!isNonEmptyString(value.medicalContact.phone)) {
          errors.push("medicalContact.phone es obligatorio");
        }
      }
    }
    if (value.notes !== undefined && typeof value.notes !== "string") {
      errors.push("notes debe ser string");
    }
    if (!isIsoDateString(value.updatedAt)) {
      errors.push("updatedAt debe ser una fecha ISO válida");
    }
  } else if (key === T3N_KV_KEYS.CONTEXT_LOCATION_PINS) {
    if (!Array.isArray(value.pins)) {
      errors.push("pins debe ser un arreglo");
    } else {
      value.pins.forEach((pin, index) => {
        const prefix = `pins[${index}]`;
        if (!isPlainRecord(pin)) {
          errors.push(`${prefix} debe ser un objeto`);
          return;
        }
        if (!isNonEmptyString(pin.id)) {
          errors.push(`${prefix}.id es obligatorio`);
        }
        if (!isNonEmptyString(pin.label)) {
          errors.push(`${prefix}.label es obligatorio`);
        }
        if (
          pin.kind !== undefined &&
          (typeof pin.kind !== "string" ||
            !LOCATION_PIN_KINDS.includes(pin.kind as LocationPinKind))
        ) {
          errors.push(`${prefix}.kind inválido`);
        }
        validateCoordinates(pin.coordinates, `${prefix}.coordinates`, errors);
        if (pin.notes !== undefined && typeof pin.notes !== "string") {
          errors.push(`${prefix}.notes debe ser string`);
        }
        if (pin.address !== undefined && typeof pin.address !== "string") {
          errors.push(`${prefix}.address debe ser string`);
        }
      });
    }
    if (!isIsoDateString(value.updatedAt)) {
      errors.push("updatedAt debe ser una fecha ISO válida");
    }
  } else if (key === T3N_KV_KEYS.CONTEXT_SCHEDULE) {
    if (value.timezone !== undefined && !isNonEmptyString(value.timezone)) {
      errors.push("timezone debe ser un string no vacío");
    }
    if (!Array.isArray(value.events)) {
      errors.push("events debe ser un arreglo");
    } else {
      value.events.forEach((ev, index) => {
        const prefix = `events[${index}]`;
        if (!isPlainRecord(ev)) {
          errors.push(`${prefix} debe ser un objeto`);
          return;
        }
        if (!isNonEmptyString(ev.id)) {
          errors.push(`${prefix}.id es obligatorio`);
        }
        if (!isNonEmptyString(ev.title)) {
          errors.push(`${prefix}.title es obligatorio`);
        }
        if (!isIsoDateString(ev.startsAt)) {
          errors.push(`${prefix}.startsAt debe ser una fecha ISO válida`);
        }
        if (ev.endsAt !== undefined && !isIsoDateString(ev.endsAt)) {
          errors.push(`${prefix}.endsAt debe ser una fecha ISO válida`);
        }
        if (
          typeof ev.privacyLevel !== "string" ||
          !SCHEDULE_PRIVACY_LEVELS.includes(
            ev.privacyLevel as SchedulePrivacyLevel
          )
        ) {
          errors.push(
            `${prefix}.privacyLevel inválido (permitidos: ${SCHEDULE_PRIVACY_LEVELS.join(", ")})`
          );
        }
        if (ev.notes !== undefined && typeof ev.notes !== "string") {
          errors.push(`${prefix}.notes debe ser string`);
        }
      });
    }
    if (!isIsoDateString(value.updatedAt)) {
      errors.push("updatedAt debe ser una fecha ISO válida");
    }
  } else if (key === T3N_KV_KEYS.PERMISSIONS_GUARDIAN) {
    validateRecipientKeyFlags(value.police, "police", errors);
    validateRecipientKeyFlags(value.hospital, "hospital", errors);
    validateRecipientKeyFlags(value.innerCircle, "innerCircle", errors);
    if (!isIsoDateString(value.updatedAt)) {
      errors.push("updatedAt debe ser una fecha ISO válida");
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: value as unknown as T3nKvValueMap[K],
    errors: []
  };
}

export function serializeT3nKvValue<K extends T3nKvKey>(
  key: K,
  value: T3nKvValueMap[K]
): string {
  const validation = validateT3nKvValue(key, value);
  if (!validation.ok) {
    throw new Error(
      `T3N KV validation failed for "${key}": ${validation.errors.join("; ")}`
    );
  }
  return JSON.stringify(validation.value);
}

export function deserializeT3nKvValue<K extends T3nKvKey>(
  key: K,
  rawJson: string
): T3nKvValueMap[K] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    throw new Error(
      `T3N KV JSON parse failed for "${key}": ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const validation = validateT3nKvValue(key, parsed);
  if (!validation.ok || !validation.value) {
    throw new Error(
      `T3N KV schema validation failed for "${key}": ${validation.errors.join("; ")}`
    );
  }

  return validation.value;
}
