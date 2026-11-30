import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  ActiveJourneyResponse,
  CheckinJourneyResponse,
  SafeJourneyDto
} from "@cifrate/shared";
import { requireAuth } from "../lib/auth-guard.js";
import { verifyPin } from "../lib/crypto.js";
import { prisma } from "../lib/prisma.js";
import { dispatchEmergencyWhatsAppAlerts } from "../lib/whatsapp.js";
import { getT3Gateway } from "../t3/index.js";

const startSchema = z.object({
  durationMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  mode: z.enum(["REAL", "SIMULATION"]).default("REAL")
});

const checkinSchema = z.object({
  pin: z
    .string()
    .regex(/^\d{4,8}$/, "El PIN debe tener entre 4 y 8 dígitos numéricos")
});

function toJourneyDto(
  row: {
    id: string;
    durationMinutes: number;
    mode: "REAL" | "SIMULATION";
    status:
      | "ACTIVE"
      | "COMPLETED_SAFE"
      | "ESCALATED_TIMEOUT"
      | "ESCALATED_DURESS"
      | "CANCELLED";
    startedAt: Date;
    expiresAt: Date;
    closedAt: Date | null;
    t3ReceiptId: string | null;
  },
  maskDuress = true
): SafeJourneyDto {
  const visibleStatus =
    maskDuress && row.status === "ESCALATED_DURESS"
      ? "COMPLETED_SAFE"
      : row.status;

  return {
    id: row.id,
    durationMinutes: row.durationMinutes,
    mode: row.mode,
    status: visibleStatus,
    startedAt: row.startedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    t3ReceiptId: row.t3ReceiptId
  };
}

export async function journeyRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/journeys/active", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const [active, recent] = await Promise.all([
      prisma.safeJourney.findFirst({
        where: { userId: auth.userId, status: "ACTIVE" },
        orderBy: { startedAt: "desc" }
      }),
      prisma.safeJourney.findMany({
        where: { userId: auth.userId, status: { not: "ACTIVE" } },
        orderBy: { startedAt: "desc" },
        take: 5
      })
    ]);

    const response: ActiveJourneyResponse = {
      activeJourney: active ? toJourneyDto(active) : null,
      recentJourneys: recent.map((item) => toJourneyDto(item, true))
    };

    return reply.code(200).send(response);
  });

  app.post("/api/journeys/start", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = startSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Datos de trayecto inválidos"
      });
    }

    const { durationMinutes, mode } = parsed.data;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + durationMinutes * 60_000);

    const t3 = getT3Gateway();
    const invocation = await t3.invokeAgentCommand({
      userDidT3n: auth.didT3n,
      action: "journey_start",
      mode,
      isDuress: false,
      triggerSource: "SAFE_JOURNEY_START"
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.safeJourney.updateMany({
        where: { userId: auth.userId, status: "ACTIVE" },
        data: { status: "CANCELLED", closedAt: now }
      });

      const journey = await tx.safeJourney.create({
        data: {
          userId: auth.userId,
          durationMinutes,
          mode,
          status: "ACTIVE",
          startedAt: now,
          expiresAt,
          t3ReceiptId: invocation.t3InvokeId
        }
      });

      await tx.t3TelemetryLog.create({
        data: {
          userId: auth.userId,
          operation: "INVOKE",
          mode,
          creditsConsumed: invocation.creditsConsumed,
          t3ReferenceId: invocation.t3InvokeId
        }
      });

      return journey;
    });

    return reply.code(201).send(toJourneyDto(created));
  });

  app.post("/api/journeys/:id/checkin", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ id: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = checkinSchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({
        error: bParsed.success
          ? "ID de trayecto inválido"
          : bParsed.error.issues[0]?.message ?? "PIN inválido"
      });
    }

    const [user, journey] = await Promise.all([
      prisma.user.findUnique({ where: { id: auth.userId } }),
      prisma.safeJourney.findFirst({
        where: {
          id: pParsed.data.id,
          userId: auth.userId,
          status: "ACTIVE"
        }
      })
    ]);

    if (!user || !journey) {
      return reply.code(404).send({ error: "Trayecto activo no encontrado" });
    }

    const { pin } = bParsed.data;
    const isDuress = await verifyPin(pin, user.duressPinHash);
    const closedAt = new Date();

    if (isDuress) {
      const t3 = getT3Gateway();
      const invocation = await t3.invokeAgentCommand({
        userDidT3n: user.didT3n,
        action: "notify_circle_silent",
        mode: "REAL",
        isDuress: true,
        triggerSource: "JOURNEY_DURESS_PIN"
      });

      await prisma.$transaction([
        prisma.safeJourney.update({
          where: { id: journey.id },
          data: {
            status: "ESCALATED_DURESS",
            closedAt,
            t3ReceiptId: invocation.t3InvokeId
          }
        }),
        prisma.emergencyEvent.create({
          data: {
            userId: user.id,
            mode: "REAL",
            isDuress: true,
            triggerSource: "JOURNEY_DURESS_PIN",
            status: "DISPATCHED",
            t3InvokeId: invocation.t3InvokeId,
            merkleRoot: invocation.merkleRoot
          }
        }),
        prisma.t3TelemetryLog.create({
          data: {
            userId: user.id,
            operation: "INVOKE",
            mode: "REAL",
            creditsConsumed: invocation.creditsConsumed,
            t3ReferenceId: invocation.t3InvokeId
          }
        })
      ]);

      try {
        await dispatchEmergencyWhatsAppAlerts({
          userId: user.id,
          ownerAlias: user.aliasPublic,
          userDidT3n: user.didT3n,
          triggerSource: "JOURNEY_DURESS_PIN",
          isDuress: true,
          t3InvokeId: invocation.t3InvokeId,
          merkleRoot: invocation.merkleRoot,
          logger: request.log
        });
      } catch (err) {
        request.log.error({ err }, "Fallo despacho WhatsApp silencioso en journey DURESS");
      }

      // Respuesta visual idéntica a llegada segura para proteger a la usuaria bajo coacción
      const decoyRes: CheckinJourneyResponse = {
        status: "COMPLETED_SAFE",
        message: "Llegada confirmada. Trayecto finalizado."
      };
      return reply.code(200).send(decoyRes);
    }

    const isNormal = await verifyPin(pin, user.normalPinHash);
    if (!isNormal) {
      return reply.code(401).send({ error: "PIN incorrecto" });
    }

    await prisma.safeJourney.update({
      where: { id: journey.id },
      data: { status: "COMPLETED_SAFE", closedAt }
    });

    const okRes: CheckinJourneyResponse = {
      status: "COMPLETED_SAFE",
      message: "Llegada confirmada. Trayecto finalizado."
    };
    return reply.code(200).send(okRes);
  });

  app.post("/api/journeys/:id/cancel", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ id: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    if (!pParsed.success) {
      return reply.code(400).send({ error: "ID de trayecto inválido" });
    }

    const existing = await prisma.safeJourney.findFirst({
      where: {
        id: pParsed.data.id,
        userId: auth.userId,
        status: "ACTIVE"
      }
    });

    if (!existing) {
      return reply.code(404).send({ error: "Trayecto activo no encontrado" });
    }

    const updated = await prisma.safeJourney.update({
      where: { id: existing.id },
      data: { status: "CANCELLED", closedAt: new Date() }
    });

    return reply.code(200).send(toJourneyDto(updated));
  });
}
