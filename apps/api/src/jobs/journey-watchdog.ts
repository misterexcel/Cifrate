import type { FastifyBaseLogger } from "fastify";
import { prisma } from "../lib/prisma.js";
import { dispatchEmergencyWhatsAppAlerts } from "../lib/whatsapp.js";
import { getT3Gateway } from "../t3/index.js";

const POLL_INTERVAL_MS = 15_000;

export function startJourneyWatchdog(logger: FastifyBaseLogger): () => void {
  let running = false;

  const sweep = async () => {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      const expired = await prisma.safeJourney.findMany({
        where: {
          status: "ACTIVE",
          expiresAt: { lte: now }
        },
        include: {
          user: { select: { id: true, didT3n: true, aliasPublic: true } }
        },
        take: 20
      });

      if (expired.length === 0) return;
      const t3 = getT3Gateway();

      for (const journey of expired) {
        // Actualización atómica para evitar escalamiento duplicado
        const claimed = await prisma.safeJourney.updateMany({
          where: { id: journey.id, status: "ACTIVE" },
          data: { status: "ESCALATED_TIMEOUT", closedAt: now }
        });
        if (claimed.count === 0) continue;

        const invocation = await t3.invokeAgentCommand({
          userDidT3n: journey.user.didT3n,
          action: "notify_circle_timeout",
          mode: journey.mode,
          isDuress: false,
          triggerSource: "JOURNEY_TIMEOUT"
        });

        await prisma.$transaction([
          prisma.safeJourney.update({
            where: { id: journey.id },
            data: { t3ReceiptId: invocation.t3InvokeId }
          }),
          prisma.emergencyEvent.create({
            data: {
              userId: journey.user.id,
              mode: journey.mode,
              isDuress: false,
              triggerSource: "JOURNEY_TIMEOUT",
              status: journey.mode === "REAL" ? "DISPATCHED" : "RESOLVED",
              t3InvokeId: invocation.t3InvokeId,
              merkleRoot: invocation.merkleRoot
            }
          }),
          prisma.t3TelemetryLog.create({
            data: {
              userId: journey.user.id,
              operation: "INVOKE",
              mode: journey.mode,
              creditsConsumed: invocation.creditsConsumed,
              t3ReferenceId: invocation.t3InvokeId
            }
          })
        ]);

        logger.warn(
          {
            journeyId: journey.id,
            mode: journey.mode,
            t3InvokeId: invocation.t3InvokeId
          },
          "SafeJourney expirado -> escalado a Agent Command en TEE"
        );

        if (journey.mode === "REAL") {
          try {
            await dispatchEmergencyWhatsAppAlerts({
              userId: journey.user.id,
              ownerAlias: journey.user.aliasPublic,
              userDidT3n: journey.user.didT3n,
              triggerSource: "JOURNEY_TIMEOUT",
              isDuress: false,
              t3InvokeId: invocation.t3InvokeId,
              merkleRoot: invocation.merkleRoot,
              logger
            });
          } catch (waErr) {
            logger.error(
              { err: waErr, journeyId: journey.id },
              "Fallo despacho WhatsApp en timeout de trayecto"
            );
          }
        }
      }
    } catch (err) {
      logger.error({ err }, "Error en journey-watchdog");
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    void sweep();
  }, POLL_INTERVAL_MS);
  timer.unref();

  return () => {
    clearInterval(timer);
  };
}
