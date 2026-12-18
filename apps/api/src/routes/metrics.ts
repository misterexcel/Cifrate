import type { FastifyInstance } from "fastify";
import type { T3MetricsResponse } from "@cifrate/shared";
import { getGuardianImpactSummary } from "../guardian/guardian-ai.service.js";
import { getSandboxSessionsCount } from "../guardian/guardian-sandbox.js";
import { prisma } from "../lib/prisma.js";
import { getT3Gateway, getT3nKvService } from "../t3/index.js";

export async function metricsRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/metrics/t3", async (_request, reply) => {
    const t3 = getT3Gateway();
    const kv = getT3nKvService();
    const guardianSummary = getGuardianImpactSummary();
    const [
      usersCount,
      verifiedGuardiansCount,
      spacesCount,
      spaceDidsCount,
      verifiedSpaceMembersCount,
      sealedEvidencesCount,
      policiesDelegatedCount,
      invocationsCount,
      telemetryAgg,
      t3LiveLedger
    ] = await Promise.all([
      prisma.user.count(),
      prisma.trustedContact.count({ where: { status: "VERIFIED" } }),
      prisma.space.count(),
      prisma.space.count({ where: { spaceDidT3n: { not: null } } }),
      prisma.spaceMember.count({
        where: {
          status: "VERIFIED",
          userId: null,
          role: "MEMBER",
          space: { type: { not: "PROTECTION" } }
        }
      }),
      prisma.evidenceRecord.count(),
      prisma.agentPolicy.count({ where: { isActive: true } }),
      prisma.t3TelemetryLog.count({ where: { operation: "INVOKE" } }),
      prisma.t3TelemetryLog.aggregate({
        _count: { id: true },
        _sum: { creditsConsumed: true }
      }),
      t3.getLiveLedgerSummary()
    ]);

    const response: T3MetricsResponse = {
      usersCount,
      verifiedGuardiansCount,
      spacesCount,
      spaceDidsCount,
      verifiedSpaceMembersCount,
      uniqueDidsTotal:
        usersCount +
        verifiedGuardiansCount +
        spaceDidsCount +
        verifiedSpaceMembersCount,
      sealedEvidencesCount,
      policiesDelegatedCount,
      invocationsCount,
      totalTelemetryOps: telemetryAgg._count.id,
      totalCreditsConsumed: Number(
        (telemetryAgg._sum.creditsConsumed ?? 0).toFixed(2)
      ),
      t3Runtime: t3.getStatus(),
      t3LiveLedger,
      guardianMetrics: {
        storageMode: kv.getStorageMode(),
        sandboxSessionsCount: getSandboxSessionsCount(),
        kvRecordsCount: kv.getRecordsCounts(),
        guardianDispatchesCount: guardianSummary.totalDispatches,
        totalKeysRead: guardianSummary.totalKeysRead,
        totalKeysBlocked: guardianSummary.totalKeysBlocked,
        byRecipient: guardianSummary.byRecipient,
        recentAuditLogs: guardianSummary.recentAuditLogs
      },
      generatedAt: new Date().toISOString()
    };

    return reply.code(200).send(response);
  });
}
