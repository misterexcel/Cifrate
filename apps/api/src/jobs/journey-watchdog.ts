import type { FastifyBaseLogger } from "fastify";
import { prisma } from "../lib/prisma.js";
import { sendPushToUsers } from "../lib/push.js";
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
          user: { select: { id: true, didT3n: true, aliasPublic: true } },
          space: {
            select: {
              id: true,
              name: true,
              type: true,
              members: {
                where: { status: "VERIFIED" },
                select: { userId: true }
              }
            }
          }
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
          if (journey.space) {
            try {
              await prisma.spacePost.create({
                data: {
                  spaceId: journey.space.id,
                  authorUserId: journey.user.id,
                  authorAlias: journey.user.aliasPublic,
                  authorDidT3n: journey.user.didT3n,
                  type: "COMMUNITY_ALERT",
                  title: "Trayecto Acompáñame sin confirmación",
                  body: `${journey.user.aliasPublic} no confirmó su llegada al vencer el temporizador (${journey.durationMinutes} min).`,
                  t3ReceiptId: invocation.t3InvokeId,
                  merkleRoot: invocation.merkleRoot
                }
              });

              const recipients = journey.space.members
                .map((m) => m.userId)
                .filter((id): id is string => Boolean(id) && id !== journey.user.id);
              if (recipients.length > 0) {
                void sendPushToUsers(recipients, {
                  title: `Cifrate · ${journey.space.name}`,
                  body: `Trayecto sin confirmación de ${journey.user.aliasPublic}.`,
                  url: `/vault/spaces?id=${encodeURIComponent(journey.space.id)}`,
                  tag: `cifrate-journey-timeout-${journey.id}`
                });
              }
            } catch (spErr) {
              logger.error(
                { err: spErr, journeyId: journey.id },
                "Fallo notificación a espacio en timeout de trayecto"
              );
            }
          }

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
