import * as webpush from "web-push";
import { env } from "../config/env.js";
import { prisma } from "./prisma.js";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidConfigured = false;

export function isPushConfigured(): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY.trim() && env.VAPID_PRIVATE_KEY.trim());
}

export function getVapidPublicKey(): string | null {
  return isPushConfigured() ? env.VAPID_PUBLIC_KEY.trim() : null;
}

function ensureVapidConfigured(): boolean {
  if (!isPushConfigured()) return false;
  if (!vapidConfigured) {
    webpush.setVapidDetails(
      env.VAPID_SUBJECT.trim() || "mailto:seguridad@cifrate.app",
      env.VAPID_PUBLIC_KEY.trim(),
      env.VAPID_PRIVATE_KEY.trim()
    );
    vapidConfigured = true;
  }
  return true;
}

export async function sendPushToUsers(
  userIds: string[],
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number; mode: "live" | "unconfigured" }> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0, mode: "unconfigured" };
  }
  if (uniqueIds.length === 0) {
    return { sent: 0, failed: 0, mode: "live" };
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: uniqueIds } }
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, mode: "live" };
  }

  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];
  const encodedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/vault",
    tag: payload.tag ?? "cifrate-alert"
  });

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth
            }
          },
          encodedPayload,
          { TTL: 3600 }
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.length > 0) {
    await prisma.pushSubscription.deleteMany({
      where: { endpoint: { in: expiredEndpoints } }
    });
  }

  return { sent, failed, mode: "live" };
}

export async function sendEmergencyPushToGuardians(
  ownerUserId: string,
  ownerAlias: string
): Promise<{ sent: number; failed: number; mode: "live" | "unconfigured" }> {
  const guardians = await prisma.trustedContact.findMany({
    where: {
      ownerId: ownerUserId,
      status: "VERIFIED",
      contactDidT3n: { not: null }
    },
    select: { contactDidT3n: true }
  });

  const guardianDids = Array.from(
    new Set(
      guardians
        .map((g) => g.contactDidT3n)
        .filter((did): did is string => Boolean(did))
    )
  );

  if (guardianDids.length === 0) {
    return {
      sent: 0,
      failed: 0,
      mode: isPushConfigured() ? "live" : "unconfigured"
    };
  }

  const users = await prisma.user.findMany({
    where: { didT3n: { in: guardianDids } },
    select: { id: true }
  });

  if (users.length === 0) {
    return {
      sent: 0,
      failed: 0,
      mode: isPushConfigured() ? "live" : "unconfigured"
    };
  }

  return sendPushToUsers(
    users.map((u) => u.id),
    {
      title: "Cifrate · Aviso de Círculo",
      body: `${ownerAlias} activó un aviso de resguardo en su círculo.`,
      url: "/vault/spaces",
      tag: `cifrate-emergency-${ownerUserId}`
    }
  );
}
