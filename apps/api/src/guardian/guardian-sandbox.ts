import { randomBytes } from "node:crypto";
import {
  T3N_KV_KEYS,
  createRecommendedGuardianPermissions,
  type ContextLocationPinsValue,
  type ContextScheduleValue,
  type ProfileHealthValue,
  type StartGuardianSandboxResponse,
  type T3nKvKey
} from "@cifrate/shared";
import { signSessionToken } from "../lib/crypto.js";
import type { T3nKvService } from "../t3/t3n-kv.service.js";

let sandboxSessionsCount = 0;

export function getSandboxSessionsCount(): number {
  return sandboxSessionsCount;
}

export function resetSandboxSessionsCount(): void {
  sandboxSessionsCount = 0;
}

/**
 * Crea una sesión aislada en Modo Demo / Sandbox con un `did:t3n` de demostración
 * y precarga datos ficticios realistas en las 4 llaves del T3N KV Map.
 */
export async function startGuardianSandboxSession(
  kvService: T3nKvService
): Promise<StartGuardianSandboxResponse> {
  const nowIso = new Date().toISOString();
  const suffix = randomBytes(12).toString("hex");
  const didT3n = `did:t3n:sandbox_${suffix}`;
  const sandboxUserId = `sandbox_${suffix}`;
  const aliasPublic = "Usuaria Demo (Sandbox)";

  const demoHealth: ProfileHealthValue = {
    bloodType: "O-",
    allergies: ["Penicilina", "Látex"],
    criticalMedications: ["Epinefrina autoinyector"],
    relevantConditions: ["Asma moderada (dato ficticio)"],
    medicalContact: {
      name: "Dra. Camila Soto (Demo)",
      phone: "+56 9 0000 1234",
      relation: "Médica tratante",
      institution: "Hospital Clínico Demo"
    },
    notes: "Ficha ficticia generada en Modo Sandbox. No contiene datos reales.",
    updatedAt: nowIso
  };

  const demoPins: ContextLocationPinsValue = {
    pins: [
      {
        id: "demo_pin_home",
        label: "Casa (Demo)",
        kind: "HOME",
        coordinates: { lat: -33.4489, lng: -70.6693, accuracyMeters: 15 },
        notes: "Conserjería 24/7 (ubicación ficticia)"
      },
      {
        id: "demo_pin_safe",
        label: "Comisaría cercana (Demo)",
        kind: "SAFE_ZONE",
        coordinates: { lat: -33.4372, lng: -70.6506 },
        notes: "Zona segura de referencia"
      }
    ],
    updatedAt: nowIso
  };

  const oneHourLater = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const demoSchedule: ContextScheduleValue = {
    timezone: "America/Santiago",
    events: [
      {
        id: "demo_ev_commute",
        title: "Trayecto nocturno a casa (Demo)",
        startsAt: nowIso,
        endsAt: oneHourLater,
        privacyLevel: "EMERGENCY_VISIBLE",
        locationLabel: "Metro Baquedano",
        source: "MANUAL"
      },
      {
        id: "demo_ev_trusted",
        title: "Control médico de rutina (Demo)",
        startsAt: tomorrow,
        privacyLevel: "TRUSTED_ONLY",
        source: "ICS_IMPORT"
      },
      {
        id: "demo_ev_private",
        title: "Nota personal confidencial (Demo)",
        startsAt: tomorrow,
        privacyLevel: "PRIVATE",
        source: "MANUAL"
      }
    ],
    updatedAt: nowIso
  };

  const demoPermissions = createRecommendedGuardianPermissions(nowIso);

  await Promise.all([
    kvService.set(didT3n, T3N_KV_KEYS.PROFILE_HEALTH, demoHealth),
    kvService.set(didT3n, T3N_KV_KEYS.CONTEXT_LOCATION_PINS, demoPins),
    kvService.set(didT3n, T3N_KV_KEYS.CONTEXT_SCHEDULE, demoSchedule),
    kvService.set(didT3n, T3N_KV_KEYS.PERMISSIONS_GUARDIAN, demoPermissions)
  ]);

  const sessionToken = await signSessionToken({
    sub: sandboxUserId,
    didT3n,
    isDuress: false
  });

  sandboxSessionsCount += 1;

  const seededKeys: T3nKvKey[] = [
    T3N_KV_KEYS.PROFILE_HEALTH,
    T3N_KV_KEYS.CONTEXT_LOCATION_PINS,
    T3N_KV_KEYS.CONTEXT_SCHEDULE,
    T3N_KV_KEYS.PERMISSIONS_GUARDIAN
  ];

  return {
    didT3n,
    aliasPublic,
    sessionToken,
    isSandbox: true,
    storageMode: kvService.getStorageMode(),
    seededKeys,
    createdAt: nowIso
  };
}
