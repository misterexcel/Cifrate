import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  AgentPolicyDto,
  EmergencyEventDto,
  EmergencyOverviewResponse,
  WhatsAppDispatchSummary
} from "@cifrate/shared";
import { requireAuth } from "../lib/auth-guard.js";
import { prisma } from "../lib/prisma.js";
import {
  dispatchEmergencyWhatsAppAlerts,
  getEffectiveWhatsAppMode
} from "../lib/whatsapp.js";
import { getT3Gateway } from "../t3/index.js";

const savePolicySchema = z.object({
  allowedActions: z
    .array(z.string().trim().min(2).max(40))
    .min(1)
    .max(6)
    .default(["notify_circle", "seal_evidence"]),
  defaultMode: z.enum(["REAL", "SIMULATION"]).default("SIMULATION")
});

const triggerSchema = z.object({
  mode: z.enum(["REAL", "SIMULATION"]),
  action: z.string().trim().min(2).max(40).default("notify_circle")
});

function toPolicyDto(row: {
  id: string;
  t3MapKey: string;
  delegationTxHash: string | null;
  allowedActions: string[];
  defaultMode: "REAL" | "SIMULATION";
  isActive: boolean;
  createdAt: Date;
}): AgentPolicyDto {
  return {
    id: row.id,
    t3MapKey: row.t3MapKey,
    delegationTxHash: row.delegationTxHash,
    allowedActions: row.allowedActions,
    defaultMode: row.defaultMode,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString()
  };
}

function toEventDto(
  row: {
    id: string;
    mode: "REAL" | "SIMULATION";
    triggerSource: string;
    status: "TRIGGERED" | "DISPATCHED" | "RESOLVED";
    t3InvokeId: string | null;
    merkleRoot: string | null;
    createdAt: Date;
  },
  notifiedGuardiansCount?: number,
  whatsappDispatch?: WhatsAppDispatchSummary | null
): EmergencyEventDto {
  return {
    id: row.id,
    mode: row.mode,
    triggerSource: row.triggerSource,
    status: row.status,
    t3InvokeId: row.t3InvokeId,
    merkleRoot: row.merkleRoot,
    notifiedGuardiansCount,
    whatsappDispatch: whatsappDispatch ?? null,
    createdAt: row.createdAt.toISOString()
  };
}

export async function emergencyRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/emergency/overview", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const [activePolicy, recentEvents, verifiedGuardiansCount] =
      await Promise.all([
        prisma.agentPolicy.findFirst({
          where: { userId: auth.userId, isActive: true },
          orderBy: { createdAt: "desc" }
        }),
        prisma.emergencyEvent.findMany({
          where: { userId: auth.userId, isDuress: false },
          orderBy: { createdAt: "desc" },
          take: 10
        }),
        prisma.trustedContact.count({
          where: { ownerId: auth.userId, status: "VERIFIED" }
        })
      ]);

    const response: EmergencyOverviewResponse = {
      activePolicy: activePolicy ? toPolicyDto(activePolicy) : null,
      recentEvents: recentEvents.map((ev) => toEventDto(ev)),
      verifiedGuardiansCount,
      whatsappMode: getEffectiveWhatsAppMode()
    };

    return reply.code(200).send(response);
  });

  app.post("/api/emergency/policy", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = savePolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Política inválida"
      });
    }

    const t3 = getT3Gateway();
    const delegated = await t3.delegateEmergencyPolicy({
      userDidT3n: auth.didT3n,
      allowedActions: parsed.data.allowedActions,
      mode: parsed.data.defaultMode
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.agentPolicy.updateMany({
        where: { userId: auth.userId, isActive: true },
        data: { isActive: false }
      });

      const policy = await tx.agentPolicy.create({
        data: {
          userId: auth.userId,
          t3MapKey: delegated.t3MapKey,
          delegationTxHash: delegated.delegationTxHash,
          allowedActions: parsed.data.allowedActions,
          defaultMode: parsed.data.defaultMode,
          isActive: true
        }
      });

      await tx.t3TelemetryLog.create({
        data: {
          userId: auth.userId,
          operation: "DELEGATION",
          mode: parsed.data.defaultMode,
          creditsConsumed: delegated.creditsConsumed,
          t3ReferenceId: delegated.delegationTxHash
        }
      });

      return policy;
    });

    return reply.code(201).send(toPolicyDto(created));
  });

  app.post("/api/emergency/trigger", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = triggerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Solicitud inválida"
      });
    }

    const { mode, action } = parsed.data;
    const t3 = getT3Gateway();
    const invocation = await t3.invokeAgentCommand({
      userDidT3n: auth.didT3n,
      action,
      mode,
      isDuress: false,
      triggerSource: "PANIC_BUTTON"
    });

    const [verifiedGuardiansCount, owner] =
      mode === "REAL"
        ? await Promise.all([
            prisma.trustedContact.count({
              where: { ownerId: auth.userId, status: "VERIFIED" }
            }),
            prisma.user.findUnique({
              where: { id: auth.userId },
              select: { aliasPublic: true }
            })
          ])
        : [0, null];

    const event = await prisma.$transaction(async (tx) => {
      const createdEvent = await tx.emergencyEvent.create({
        data: {
          userId: auth.userId,
          mode,
          isDuress: false,
          triggerSource: "PANIC_BUTTON",
          status: mode === "REAL" ? "DISPATCHED" : "RESOLVED",
          t3InvokeId: invocation.t3InvokeId,
          merkleRoot: invocation.merkleRoot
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

      return createdEvent;
    });

    let whatsappDispatch: WhatsAppDispatchSummary | null = null;
    if (mode === "REAL") {
      try {
        whatsappDispatch = await dispatchEmergencyWhatsAppAlerts({
          userId: auth.userId,
          ownerAlias: owner?.aliasPublic ?? "Usuaria Cifrate",
          userDidT3n: auth.didT3n,
          triggerSource: "PANIC_BUTTON",
          isDuress: false,
          t3InvokeId: invocation.t3InvokeId,
          merkleRoot: invocation.merkleRoot,
          logger: request.log
        });
      } catch (err) {
        request.log.error({ err }, "Fallo despacho WhatsApp en emergency/trigger");
      }
    }

    return reply
      .code(201)
      .send(toEventDto(event, verifiedGuardiansCount, whatsappDispatch));
  });
}
