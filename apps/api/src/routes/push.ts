import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  PushPublicKeyResponse,
  PushStatusResponse,
  PushTestResponse
} from "@cifrate/shared";
import { requireAuth } from "../lib/auth-guard.js";
import { prisma } from "../lib/prisma.js";
import {
  getVapidPublicKey,
  isPushConfigured,
  sendPushToUsers
} from "../lib/push.js";

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(6).max(256)
  }),
  userAgent: z.string().trim().max(240).optional()
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048).optional()
});

export async function pushRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/push/public-key", async (_request, reply) => {
    const publicKey = getVapidPublicKey();
    const res: PushPublicKeyResponse = {
      enabled: Boolean(publicKey),
      publicKey
    };
    return reply.code(200).send(res);
  });

  app.get("/api/push/status", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const subscribedCount = await prisma.pushSubscription.count({
      where: { userId: auth.userId }
    });
    const res: PushStatusResponse = {
      enabled: isPushConfigured(),
      subscribedCount
    };
    return reply.code(200).send(res);
  });

  app.post("/api/push/subscribe", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = subscribeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error:
          parsed.error.issues[0]?.message ?? "Suscripción Web Push inválida"
      });
    }

    await prisma.pushSubscription.upsert({
      where: { endpoint: parsed.data.endpoint },
      update: {
        userId: auth.userId,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        userAgent: parsed.data.userAgent ?? null
      },
      create: {
        userId: auth.userId,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        userAgent: parsed.data.userAgent ?? null
      }
    });

    const subscribedCount = await prisma.pushSubscription.count({
      where: { userId: auth.userId }
    });
    const res: PushStatusResponse = {
      enabled: isPushConfigured(),
      subscribedCount
    };
    return reply.code(201).send(res);
  });

  app.delete("/api/push/subscribe", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = unsubscribeSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: "Parámetros inválidos" });
    }

    if (parsed.data.endpoint) {
      await prisma.pushSubscription.deleteMany({
        where: { userId: auth.userId, endpoint: parsed.data.endpoint }
      });
    } else {
      await prisma.pushSubscription.deleteMany({
        where: { userId: auth.userId }
      });
    }

    const subscribedCount = await prisma.pushSubscription.count({
      where: { userId: auth.userId }
    });
    const res: PushStatusResponse = {
      enabled: isPushConfigured(),
      subscribedCount
    };
    return reply.code(200).send(res);
  });

  app.post("/api/push/test", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const result = await sendPushToUsers([auth.userId], {
      title: "Cifrate",
      body: "Notificaciones push discretas activas en este dispositivo.",
      url: "/vault/settings",
      tag: "cifrate-test"
    });

    const res: PushTestResponse = result;
    return reply.code(200).send(res);
  });
}
