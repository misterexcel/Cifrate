import test from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://cifrate:cifrate_dev@localhost:5433/cifrate_db?schema=public";
process.env.JWT_SECRET =
  process.env.JWT_SECRET ||
  "cifrate_test_secret_at_least_32_characters_long_001";
process.env.T3_MODE = "mock";

import {
  T3N_KV_KEYS,
  createRecommendedGuardianPermissions,
  deserializeT3nKvValue,
  serializeT3nKvValue,
  validateT3nKvValue,
  type ContextLocationPinsValue,
  type ContextScheduleValue,
  type ProfileHealthValue,
  type T3nKvKey,
  type T3nKvStorageMode
} from "@cifrate/shared";
import {
  InMemoryT3nKvStore,
  T3nKvService,
  type IT3nKvStore
} from "../t3/t3n-kv.service.js";
import {
  clearGuardianAuditLogs,
  dispatchGuardianAlert,
  getGuardianImpactSummary
} from "./guardian-ai.service.js";

const TEST_DID = "did:t3n:0123456789abcdef0123456789abcdef01234567";
const NOW_ISO = "2026-12-17T23:30:00.000Z";

const SAMPLE_HEALTH: ProfileHealthValue = {
  bloodType: "O-",
  allergies: ["Penicilina", "Látex"],
  criticalMedications: ["Epinefrina autoinyector"],
  relevantConditions: ["Asma moderada"],
  medicalContact: {
    name: "Dra. Camila Soto",
    phone: "+56987654321",
    relation: "Médica tratante",
    institution: "Hospital Clínico UC"
  },
  updatedAt: NOW_ISO
};

const SAMPLE_PINS: ContextLocationPinsValue = {
  pins: [
    {
      id: "pin_home",
      label: "Casa",
      kind: "HOME",
      coordinates: { lat: -33.4489, lng: -70.6693, accuracyMeters: 15 },
      notes: "Conserjería 24/7"
    },
    {
      id: "pin_safe",
      label: "Comisaría cercana",
      kind: "SAFE_ZONE",
      coordinates: { lat: -33.4372, lng: -70.6506 }
    }
  ],
  updatedAt: NOW_ISO
};

const SAMPLE_SCHEDULE: ContextScheduleValue = {
  timezone: "America/Santiago",
  events: [
    {
      id: "ev_1",
      title: "Trayecto nocturno a casa",
      startsAt: "2026-12-17T22:00:00.000Z",
      endsAt: "2026-12-17T23:00:00.000Z",
      privacyLevel: "EMERGENCY_VISIBLE",
      locationLabel: "Metro Baquedano",
      source: "MANUAL"
    },
    {
      id: "ev_2",
      title: "Sesión médica confidencial",
      startsAt: "2026-12-18T14:00:00.000Z",
      privacyLevel: "TRUSTED_ONLY",
      source: "ICS_IMPORT"
    },
    {
      id: "ev_3",
      title: "Nota personal privada",
      startsAt: "2026-12-18T18:00:00.000Z",
      privacyLevel: "PRIVATE",
      source: "MANUAL"
    }
  ],
  updatedAt: NOW_ISO
};

class SpyT3nKvStore implements IT3nKvStore {
  private readonly inner = new InMemoryT3nKvStore();
  readonly readKeys: T3nKvKey[] = [];

  getStorageMode(): T3nKvStorageMode {
    return this.inner.getStorageMode();
  }

  async getRaw(didT3n: string, key: T3nKvKey): Promise<string | null> {
    this.readKeys.push(key);
    return await this.inner.getRaw(didT3n, key);
  }

  async setRaw(
    didT3n: string,
    key: T3nKvKey,
    serializedJson: string
  ): Promise<void> {
    await this.inner.setRaw(didT3n, key, serializedJson);
  }
}

test("Esquema T3N KV valida y serializa/deserializa las 4 llaves y rechaza datos inválidos", () => {
  const healthRaw = serializeT3nKvValue(T3N_KV_KEYS.PROFILE_HEALTH, SAMPLE_HEALTH);
  assert.deepEqual(
    deserializeT3nKvValue(T3N_KV_KEYS.PROFILE_HEALTH, healthRaw),
    SAMPLE_HEALTH
  );

  const pinsRaw = serializeT3nKvValue(T3N_KV_KEYS.CONTEXT_LOCATION_PINS, SAMPLE_PINS);
  assert.deepEqual(
    deserializeT3nKvValue(T3N_KV_KEYS.CONTEXT_LOCATION_PINS, pinsRaw),
    SAMPLE_PINS
  );

  const scheduleRaw = serializeT3nKvValue(T3N_KV_KEYS.CONTEXT_SCHEDULE, SAMPLE_SCHEDULE);
  assert.deepEqual(
    deserializeT3nKvValue(T3N_KV_KEYS.CONTEXT_SCHEDULE, scheduleRaw),
    SAMPLE_SCHEDULE
  );

  const perms = createRecommendedGuardianPermissions(NOW_ISO);
  const permsRaw = serializeT3nKvValue(T3N_KV_KEYS.PERMISSIONS_GUARDIAN, perms);
  assert.deepEqual(
    deserializeT3nKvValue(T3N_KV_KEYS.PERMISSIONS_GUARDIAN, permsRaw),
    perms
  );

  const badHealth = validateT3nKvValue(T3N_KV_KEYS.PROFILE_HEALTH, {
    ...SAMPLE_HEALTH,
    bloodType: "Z+"
  });
  assert.equal(badHealth.ok, false);

  const badPins = validateT3nKvValue(T3N_KV_KEYS.CONTEXT_LOCATION_PINS, {
    pins: [
      {
        id: "p1",
        label: "Inválido",
        coordinates: { lat: 120, lng: -70 }
      }
    ],
    updatedAt: NOW_ISO
  });
  assert.equal(badPins.ok, false);
});

test("dispatchGuardianAlert enruta payloads diferenciados y solo lee llaves autorizadas", async () => {
  clearGuardianAuditLogs();
  const spyStore = new SpyT3nKvStore();
  const kvService = new T3nKvService(spyStore);

  await kvService.set(TEST_DID, T3N_KV_KEYS.PROFILE_HEALTH, SAMPLE_HEALTH);
  await kvService.set(TEST_DID, T3N_KV_KEYS.CONTEXT_LOCATION_PINS, SAMPLE_PINS);
  await kvService.set(TEST_DID, T3N_KV_KEYS.CONTEXT_SCHEDULE, SAMPLE_SCHEDULE);
  await kvService.set(
    TEST_DID,
    T3N_KV_KEYS.PERMISSIONS_GUARDIAN,
    createRecommendedGuardianPermissions(NOW_ISO)
  );

  const result = await dispatchGuardianAlert(
    {
      didT3n: TEST_DID,
      incident: {
        incidentType: "PANIC_BUTTON",
        summary: "Botón de pánico activado en trayecto",
        mode: "REAL",
        userAlias: "Sofía",
        currentLocation: { lat: -33.442, lng: -70.654, label: "Alameda" },
        occurredAt: NOW_ISO
      },
      recipients: ["hospital", "police", "inner_circle"]
    },
    { kvService }
  );

  assert.equal(result.storageMode, "memory_fallback");
  assert.equal(result.auditLog.policyFound, true);

  // `context:schedule` no fue autorizado por nadie -> NUNCA debe leerse del KV Map
  assert.equal(spyStore.readKeys.includes(T3N_KV_KEYS.CONTEXT_SCHEDULE), false);
  assert.deepEqual(result.auditLog.keysReadFromKv, [
    T3N_KV_KEYS.PROFILE_HEALTH,
    T3N_KV_KEYS.CONTEXT_LOCATION_PINS
  ]);
  assert.deepEqual(result.auditLog.keysDeniedByPolicy, [
    T3N_KV_KEYS.CONTEXT_SCHEDULE
  ]);

  // Hospital: recibe ficha médica + ubicaciones
  assert.ok(result.payloads.hospital);
  assert.deepEqual(result.payloads.hospital.medicalProfile, SAMPLE_HEALTH);
  assert.equal(result.payloads.hospital.relevantLocation.savedPins.length, 2);
  assert.deepEqual(result.payloads.hospital.sharedKeys, [
    T3N_KV_KEYS.PROFILE_HEALTH,
    T3N_KV_KEYS.CONTEXT_LOCATION_PINS
  ]);

  // Policía: ubicación + resumen, SIN ficha médica
  assert.ok(result.payloads.police);
  assert.equal(result.payloads.police.incidentSummary, "Botón de pánico activado en trayecto");
  assert.equal(result.payloads.police.location.savedPins.length, 2);
  assert.equal("authorizedMedicalProfile" in result.payloads.police, false);
  assert.deepEqual(result.payloads.police.sharedKeys, [
    T3N_KV_KEYS.CONTEXT_LOCATION_PINS
  ]);

  // Inner circle: estado de alerta + ubicación, SIN ficha médica
  assert.ok(result.payloads.inner_circle);
  assert.equal(result.payloads.inner_circle.alertStatus, "ACTIVE_EMERGENCY");
  assert.equal(result.payloads.inner_circle.location.savedPins.length, 2);
  assert.equal("authorizedMedicalProfile" in result.payloads.inner_circle, false);
  assert.deepEqual(result.payloads.inner_circle.sharedKeys, [
    T3N_KV_KEYS.CONTEXT_LOCATION_PINS
  ]);

  // Auditoría estructurada lista para /vault/impact/
  const impact = getGuardianImpactSummary(TEST_DID);
  assert.equal(impact.totalDispatches, 1);
  assert.equal(impact.totalKeysRead, 2);
  assert.equal(impact.totalKeysBlocked, 1);
  assert.equal(impact.byRecipient.hospital, 1);
  assert.equal(impact.byRecipient.police, 1);
  assert.equal(impact.byRecipient.inner_circle, 1);
});

test("dispatchGuardianAlert es fail-closed si no existe permissions:guardian", async () => {
  const spyStore = new SpyT3nKvStore();
  const kvService = new T3nKvService(spyStore);

  // Datos guardados pero sin política permissions:guardian
  await kvService.set(TEST_DID, T3N_KV_KEYS.PROFILE_HEALTH, SAMPLE_HEALTH);
  await kvService.set(TEST_DID, T3N_KV_KEYS.CONTEXT_LOCATION_PINS, SAMPLE_PINS);

  const result = await dispatchGuardianAlert(
    {
      didT3n: TEST_DID,
      incident: {
        incidentType: "JOURNEY_TIMEOUT",
        summary: "Tiempo de trayecto excedido",
        mode: "SIMULATION",
        occurredAt: NOW_ISO
      },
      recipients: ["hospital", "police", "inner_circle"]
    },
    { kvService }
  );

  assert.equal(result.auditLog.policyFound, false);
  assert.deepEqual(result.auditLog.keysReadFromKv, []);
  assert.equal(result.auditLog.keysDeniedByPolicy.length, 3);
  // Solo se leyó permissions:guardian, ninguna llave de datos privados
  assert.deepEqual(spyStore.readKeys, [T3N_KV_KEYS.PERMISSIONS_GUARDIAN]);
  assert.equal(result.payloads.hospital?.medicalProfile, null);
  assert.equal(result.payloads.police?.location.savedPins.length, 0);
  assert.equal(result.payloads.inner_circle?.alertStatus, "SIMULATION_DRILL");
});

test("dispatchGuardianAlert respeta permiso explícito de schedule y profile:health para inner_circle", async () => {
  const kvService = new T3nKvService(new InMemoryT3nKvStore());

  await kvService.set(TEST_DID, T3N_KV_KEYS.PROFILE_HEALTH, SAMPLE_HEALTH);
  await kvService.set(TEST_DID, T3N_KV_KEYS.CONTEXT_SCHEDULE, SAMPLE_SCHEDULE);
  await kvService.set(TEST_DID, T3N_KV_KEYS.PERMISSIONS_GUARDIAN, {
    police: {
      "profile:health": false,
      "context:location_pins": false,
      "context:schedule": true
    },
    hospital: {
      "profile:health": true,
      "context:location_pins": false,
      "context:schedule": false
    },
    innerCircle: {
      "profile:health": true,
      "context:location_pins": false,
      "context:schedule": true
    },
    updatedAt: NOW_ISO
  });

  const result = await dispatchGuardianAlert(
    {
      didT3n: TEST_DID,
      incident: {
        incidentType: "MEDICAL_EMERGENCY",
        summary: "Crisis asmática severa",
        mode: "REAL",
        occurredAt: NOW_ISO
      },
      recipients: ["police", "inner_circle"]
    },
    { kvService }
  );

  // Inner circle recibe ficha médica porque fue explícitamente autorizada
  assert.deepEqual(
    result.payloads.inner_circle?.authorizedMedicalProfile,
    SAMPLE_HEALTH
  );
  // Inner circle recibe EMERGENCY_VISIBLE + TRUSTED_ONLY, nunca PRIVATE
  assert.equal(result.payloads.inner_circle?.scheduleContext?.length, 2);

  // Policía recibe solo EMERGENCY_VISIBLE, nunca TRUSTED_ONLY ni PRIVATE
  assert.equal(result.payloads.police?.scheduleContext?.length, 1);
  assert.equal(
    result.payloads.police?.scheduleContext?.[0]?.privacyLevel,
    "EMERGENCY_VISIBLE"
  );
  assert.equal("authorizedMedicalProfile" in (result.payloads.police ?? {}), false);
});

test("startGuardianSandboxSession crea DID aislado, precarga 4 llaves y contabiliza sesión demo", async () => {
  const {
    getSandboxSessionsCount,
    resetSandboxSessionsCount,
    startGuardianSandboxSession
  } = await import("./guardian-sandbox.js");

  resetSandboxSessionsCount();
  const kvService = new T3nKvService(new InMemoryT3nKvStore());
  const session = await startGuardianSandboxSession(kvService);

  assert.equal(session.isSandbox, true);
  assert.ok(session.didT3n.startsWith("did:t3n:sandbox_"));
  assert.ok(session.sessionToken.length > 20);
  assert.equal(session.seededKeys.length, 4);
  assert.equal(getSandboxSessionsCount(), 1);
  assert.equal(kvService.getRecordsCounts().total, 4);

  const sim = await dispatchGuardianAlert(
    {
      didT3n: session.didT3n,
      incident: {
        incidentType: "PANIC_BUTTON",
        summary: "Prueba en Modo Sandbox",
        mode: "SIMULATION"
      },
      recipients: ["hospital", "police", "inner_circle"]
    },
    { kvService }
  );
  assert.ok(sim.payloads.hospital?.medicalProfile);
  assert.equal("authorizedMedicalProfile" in (sim.payloads.police ?? {}), false);
  assert.equal("authorizedMedicalProfile" in (sim.payloads.inner_circle ?? {}), false);
});
