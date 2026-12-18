import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  T3N_KV_KEYS,
  createDefaultGuardianPermissions,
  isT3nKvKey,
  validateT3nKvValue,
  type GuardianVaultStateResponse,
  type SaveGuardianKvResponse
} from "@cifrate/shared";
import { dispatchGuardianAlert } from "../guardian/guardian-ai.service.js";
import { startGuardianSandboxSession } from "../guardian/guardian-sandbox.js";
import { requireAuth } from "../lib/auth-guard.js";
import { getT3nKvService } from "../t3/index.js";

const saveKvBodySchema = z.object({
  key: z.string().min(1),
  value: z.unknown()
});

const simulateBodySchema = z.object({
  incident: z.object({
    incidentType: z.enum([
      "PANIC_BUTTON",
      "MEDICAL_EMERGENCY",
      "JOURNEY_TIMEOUT",
      "DURESS_PIN",
      "COMMUNITY_ALERT",
      "CUSTOM"
    ]),
    summary: z.string().trim().min(3).max(400),
    mode: z.enum(["REAL", "SIMULATION"]).default("SIMULATION"),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
    userAlias: z.string().trim().max(80).optional(),
    currentLocation: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracyMeters: z.number().min(0).optional(),
        label: z.string().trim().max(120).optional()
      })
      .optional(),
    occurredAt: z.string().optional()
  }),
  recipients: z
    .array(z.enum(["police", "hospital", "inner_circle"]))
    .min(1, "Selecciona al menos un destinatario")
});

export async function guardianRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/guardian/sandbox", async (_request, reply) => {
    const kv = getT3nKvService();
    const result = await startGuardianSandboxSession(kv);
    return reply.code(201).send(result);
  });

  app.get("/api/guardian/vault", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const kv = getT3nKvService();
    const [profileHealth, locationPins, schedule, storedPermissions] =
      await Promise.all([
        kv.get(auth.didT3n, T3N_KV_KEYS.PROFILE_HEALTH),
        kv.get(auth.didT3n, T3N_KV_KEYS.CONTEXT_LOCATION_PINS),
        kv.get(auth.didT3n, T3N_KV_KEYS.CONTEXT_SCHEDULE),
        kv.get(auth.didT3n, T3N_KV_KEYS.PERMISSIONS_GUARDIAN)
      ]);

    const response: GuardianVaultStateResponse = {
      didT3n: auth.didT3n,
      storageMode: kv.getStorageMode(),
      profileHealth,
      locationPins,
      schedule,
      permissions: storedPermissions ?? createDefaultGuardianPermissions(),
      policyConfigured: storedPermissions !== null
    };

    return reply.code(200).send(response);
  });

  app.put("/api/guardian/kv", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = saveKvBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Solicitud inválida"
      });
    }

    const { key, value } = parsed.data;
    if (!isT3nKvKey(key)) {
      return reply.code(400).send({
        error: `Llave T3N KV no soportada: "${key}"`
      });
    }

    const validation = validateT3nKvValue(key, value);
    if (!validation.ok || !validation.value) {
      return reply.code(400).send({
        error: validation.errors.join("; ")
      });
    }

    const kv = getT3nKvService();
    await kv.set(auth.didT3n, key, validation.value);

    const response: SaveGuardianKvResponse = {
      ok: true,
      key,
      storageMode: kv.getStorageMode(),
      savedAt: new Date().toISOString()
    };

    return reply.code(200).send(response);
  });

  app.post("/api/guardian/simulate", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = simulateBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Solicitud de simulación inválida"
      });
    }

    const kv = getT3nKvService();
    const result = await dispatchGuardianAlert(
      {
        didT3n: auth.didT3n,
        incident: parsed.data.incident,
        recipients: parsed.data.recipients
      },
      {
        kvService: kv,
        logger: request.log
      }
    );

    return reply.code(200).send(result);
  });
}
