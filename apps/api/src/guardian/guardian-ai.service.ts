import { randomUUID } from "node:crypto";
import {
  GUARDIAN_DATA_KEYS,
  T3N_KV_KEYS,
  createDefaultGuardianPermissions,
  isValidDidT3n,
  type ContextLocationPinsValue,
  type ContextScheduleValue,
  type DispatchGuardianAlertResult,
  type GuardianDispatchAuditLog,
  type GuardianIncidentContext,
  type GuardianReadableKey,
  type GuardianRecipient,
  type GuardianRecipientAuditEntry,
  type GuardianRecipientKeyFlags,
  type GuardianRecipientPayloads,
  type HospitalAlertPayload,
  type InnerCircleAlertPayload,
  type PermissionsGuardianValue,
  type PoliceAlertPayload,
  type ProfileHealthValue,
  type ScheduleEventItem
} from "@cifrate/shared";
import { createT3nKvService, type T3nKvService } from "../t3/t3n-kv.service.js";

export interface DispatchGuardianAlertInput {
  didT3n: string;
  incident: GuardianIncidentContext;
  recipients: GuardianRecipient[];
}

export interface GuardianAiDependencies {
  kvService?: T3nKvService;
  auditSink?: (log: GuardianDispatchAuditLog) => void | Promise<void>;
  logger?: {
    info: (payload: Record<string, unknown>, message: string) => void;
  };
}

export interface GuardianImpactSummary {
  totalDispatches: number;
  totalKeysRead: number;
  totalKeysBlocked: number;
  byRecipient: Record<GuardianRecipient, number>;
  recentAuditLogs: GuardianDispatchAuditLog[];
}

const VALID_RECIPIENTS = new Set<GuardianRecipient>([
  "police",
  "hospital",
  "inner_circle"
]);

const MAX_IN_MEMORY_AUDIT_LOGS = 200;
const guardianAuditLogs: GuardianDispatchAuditLog[] = [];

export function getGuardianAuditLogs(didT3n?: string): GuardianDispatchAuditLog[] {
  if (!didT3n) {
    return [...guardianAuditLogs];
  }
  const normalized = didT3n.trim();
  return guardianAuditLogs.filter((entry) => entry.didT3n === normalized);
}

export function getGuardianImpactSummary(didT3n?: string): GuardianImpactSummary {
  const logs = getGuardianAuditLogs(didT3n);
  const byRecipient: Record<GuardianRecipient, number> = {
    police: 0,
    hospital: 0,
    inner_circle: 0
  };
  let totalKeysRead = 0;
  let totalKeysBlocked = 0;

  for (const log of logs) {
    totalKeysRead += log.keysReadFromKv.length;
    totalKeysBlocked += log.keysDeniedByPolicy.length;
    for (const r of log.recipientAudits) {
      if (r.payloadGenerated) {
        byRecipient[r.recipient] += 1;
      }
    }
  }

  return {
    totalDispatches: logs.length,
    totalKeysRead,
    totalKeysBlocked,
    byRecipient,
    recentAuditLogs: logs.slice(-20).reverse()
  };
}

export function clearGuardianAuditLogs(): void {
  guardianAuditLogs.length = 0;
}

function recordAuditLog(log: GuardianDispatchAuditLog): void {
  guardianAuditLogs.push(log);
  if (guardianAuditLogs.length > MAX_IN_MEMORY_AUDIT_LOGS) {
    guardianAuditLogs.splice(0, guardianAuditLogs.length - MAX_IN_MEMORY_AUDIT_LOGS);
  }
}

function mapRecipientToPermissionGroup(
  recipient: GuardianRecipient
): "police" | "hospital" | "innerCircle" {
  switch (recipient) {
    case "police":
      return "police";
    case "hospital":
      return "hospital";
    case "inner_circle":
      return "innerCircle";
  }
}

function getAuthorizedKeysForFlags(
  flags: GuardianRecipientKeyFlags
): GuardianReadableKey[] {
  return GUARDIAN_DATA_KEYS.filter((key) => flags[key] === true);
}

function filterScheduleForRecipient(
  schedule: ContextScheduleValue | undefined,
  recipient: GuardianRecipient
): ScheduleEventItem[] | undefined {
  if (!schedule) {
    return undefined;
  }
  const allowedLevels =
    recipient === "inner_circle"
      ? new Set(["EMERGENCY_VISIBLE", "TRUSTED_ONLY"])
      : new Set(["EMERGENCY_VISIBLE"]);

  return schedule.events.filter((ev) => allowedLevels.has(ev.privacyLevel));
}

/**
 * Núcleo de enrutamiento del Guardian AI basado en permisos granulares (`permissions:guardian`).
 *
 * Reglas de privacidad garantizadas:
 * 1. Política fail-closed: si no existe `permissions:guardian`, no se lee ni comparte ninguna llave.
 * 2. Lectura mínima: solo se consultan en el T3N KV Map las llaves autorizadas por al menos
 *    un destinatario solicitado.
 * 3. Aislamiento por destinatario: cada payload recibe únicamente las llaves explícitamente
 *    autorizadas para ese destinatario (p. ej. `profile:health` nunca se expone a policía ni
 *    a inner circle salvo permiso explícito).
 * 4. Auditoría estructurada: registra qué llaves se evaluaron, leyeron, compartieron y bloquearon.
 */
export async function dispatchGuardianAlert(
  input: DispatchGuardianAlertInput,
  deps: GuardianAiDependencies = {}
): Promise<DispatchGuardianAlertResult> {
  const didT3n = input.didT3n.trim();
  if (!isValidDidT3n(didT3n)) {
    throw new Error(`DID T3N inválido para Guardian AI: "${input.didT3n}"`);
  }

  const requestedRecipients = Array.from(new Set(input.recipients)).filter(
    (recipient): recipient is GuardianRecipient => VALID_RECIPIENTS.has(recipient)
  );
  if (requestedRecipients.length === 0) {
    throw new Error(
      "Debe especificar al menos un destinatario válido (police, hospital, inner_circle)"
    );
  }

  const kvService = deps.kvService ?? createT3nKvService();
  const timestamp = new Date().toISOString();
  const occurredAt = input.incident.occurredAt ?? timestamp;
  const severity =
    input.incident.severity ??
    (input.incident.incidentType === "MEDICAL_EMERGENCY" ||
    input.incident.incidentType === "DURESS_PIN"
      ? "CRITICAL"
      : "HIGH");

  // 1. Leer política de permisos del usuario (fail-closed si no existe).
  const storedPermissions = await kvService.get(
    didT3n,
    T3N_KV_KEYS.PERMISSIONS_GUARDIAN
  );
  const policyFound = storedPermissions !== null;
  const permissions: PermissionsGuardianValue =
    storedPermissions ?? createDefaultGuardianPermissions(timestamp);

  // 2. Calcular qué llaves autoriza cada destinatario y el conjunto mínimo a leer del KV Map.
  const authorizedByRecipient = new Map<GuardianRecipient, GuardianReadableKey[]>();
  const keysToReadSet = new Set<GuardianReadableKey>();

  for (const recipient of requestedRecipients) {
    const group = mapRecipientToPermissionGroup(recipient);
    const authorizedKeys = getAuthorizedKeysForFlags(permissions[group]);
    authorizedByRecipient.set(recipient, authorizedKeys);
    for (const key of authorizedKeys) {
      keysToReadSet.add(key);
    }
  }

  const keysReadFromKv = GUARDIAN_DATA_KEYS.filter((key) =>
    keysToReadSet.has(key)
  );
  const keysDeniedByPolicy = GUARDIAN_DATA_KEYS.filter(
    (key) => !keysToReadSet.has(key)
  );

  // 3. Leer EXCLUSIVAMENTE las llaves autorizadas del T3N KV Map.
  const kvData: {
    health?: ProfileHealthValue;
    locations?: ContextLocationPinsValue;
    schedule?: ContextScheduleValue;
  } = {};

  if (keysReadFromKv.length > 0) {
    const fetched = await kvService.getMany(didT3n, keysReadFromKv);
    kvData.health = fetched[T3N_KV_KEYS.PROFILE_HEALTH];
    kvData.locations = fetched[T3N_KV_KEYS.CONTEXT_LOCATION_PINS];
    kvData.schedule = fetched[T3N_KV_KEYS.CONTEXT_SCHEDULE];
  }

  // 4. Construir payloads diferenciados por destinatario + auditoría por destinatario.
  const payloads: GuardianRecipientPayloads = {};
  const recipientAudits: GuardianRecipientAuditEntry[] = [];

  for (const recipient of requestedRecipients) {
    const group = mapRecipientToPermissionGroup(recipient);
    const keysAuthorized = authorizedByRecipient.get(recipient) ?? [];
    const authorizedSet = new Set(keysAuthorized);
    const keysBlocked = GUARDIAN_DATA_KEYS.filter((k) => !authorizedSet.has(k));

    const canReadHealth = authorizedSet.has(T3N_KV_KEYS.PROFILE_HEALTH);
    const canReadLocations = authorizedSet.has(T3N_KV_KEYS.CONTEXT_LOCATION_PINS);
    const canReadSchedule = authorizedSet.has(T3N_KV_KEYS.CONTEXT_SCHEDULE);

    const sharedKeys: GuardianReadableKey[] = [];
    if (canReadHealth && kvData.health) {
      sharedKeys.push(T3N_KV_KEYS.PROFILE_HEALTH);
    }
    if (canReadLocations && kvData.locations) {
      sharedKeys.push(T3N_KV_KEYS.CONTEXT_LOCATION_PINS);
    }
    if (canReadSchedule && kvData.schedule) {
      sharedKeys.push(T3N_KV_KEYS.CONTEXT_SCHEDULE);
    }

    const savedPins = canReadLocations && kvData.locations ? kvData.locations.pins : [];
    const currentLocation = input.incident.currentLocation ?? null;
    const filteredSchedule = canReadSchedule
      ? filterScheduleForRecipient(kvData.schedule, recipient)
      : undefined;

    if (recipient === "hospital") {
      const hospitalPayload: HospitalAlertPayload = {
        recipient: "hospital",
        didT3n,
        incidentType: input.incident.incidentType,
        mode: input.incident.mode,
        severity,
        occurredAt,
        summary: input.incident.summary,
        medicalProfile: canReadHealth ? (kvData.health ?? null) : null,
        relevantLocation: {
          current: currentLocation,
          savedPins
        },
        ...(filteredSchedule !== undefined ? { scheduleContext: filteredSchedule } : {}),
        sharedKeys
      };
      payloads.hospital = hospitalPayload;
    } else if (recipient === "police") {
      const policePayload: PoliceAlertPayload = {
        recipient: "police",
        didT3n,
        ...(input.incident.userAlias ? { userAlias: input.incident.userAlias } : {}),
        incidentType: input.incident.incidentType,
        mode: input.incident.mode,
        severity,
        occurredAt,
        incidentSummary: input.incident.summary,
        location: {
          current: currentLocation,
          savedPins
        },
        ...(filteredSchedule !== undefined ? { scheduleContext: filteredSchedule } : {}),
        ...(canReadHealth && kvData.health
          ? { authorizedMedicalProfile: kvData.health }
          : {}),
        sharedKeys
      };
      payloads.police = policePayload;
    } else if (recipient === "inner_circle") {
      const innerCirclePayload: InnerCircleAlertPayload = {
        recipient: "inner_circle",
        didT3n,
        ...(input.incident.userAlias ? { userAlias: input.incident.userAlias } : {}),
        alertStatus:
          input.incident.mode === "REAL" ? "ACTIVE_EMERGENCY" : "SIMULATION_DRILL",
        incidentType: input.incident.incidentType,
        mode: input.incident.mode,
        occurredAt,
        summary: input.incident.summary,
        location: {
          current: currentLocation,
          savedPins
        },
        ...(filteredSchedule !== undefined ? { scheduleContext: filteredSchedule } : {}),
        ...(canReadHealth && kvData.health
          ? { authorizedMedicalProfile: kvData.health }
          : {}),
        sharedKeys
      };
      payloads.inner_circle = innerCirclePayload;
    }

    recipientAudits.push({
      recipient,
      permissionGroup: group,
      keysAuthorized,
      keysShared: sharedKeys,
      keysBlocked,
      payloadGenerated: true
    });
  }

  const dispatchId = `grd_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const storageMode = kvService.getStorageMode();

  const auditLog: GuardianDispatchAuditLog = {
    dispatchId,
    didT3n,
    incidentType: input.incident.incidentType,
    mode: input.incident.mode,
    storageMode,
    timestamp,
    requestedRecipients,
    policyFound,
    keysEvaluated: [...GUARDIAN_DATA_KEYS],
    keysReadFromKv,
    keysDeniedByPolicy,
    recipientAudits
  };

  recordAuditLog(auditLog);
  if (deps.auditSink) {
    await deps.auditSink(auditLog);
  }
  if (deps.logger) {
    deps.logger.info(
      {
        event: "guardian_ai.dispatch",
        dispatchId: auditLog.dispatchId,
        didT3n: auditLog.didT3n,
        storageMode: auditLog.storageMode,
        keysReadFromKv: auditLog.keysReadFromKv,
        keysDeniedByPolicy: auditLog.keysDeniedByPolicy,
        recipientAudits: auditLog.recipientAudits
      },
      "Guardian AI alert dispatched with granular KV permissions"
    );
  }

  return {
    dispatchId,
    didT3n,
    timestamp,
    storageMode,
    payloads,
    auditLog
  };
}
