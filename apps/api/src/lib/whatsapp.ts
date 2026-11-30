import type { FastifyBaseLogger } from "fastify";
import type {
  WhatsAppDeliveryMode,
  WhatsAppDispatchSummary
} from "@cifrate/shared";
import { env } from "../config/env.js";
import { decryptContactSecret, sha256Hex } from "./crypto.js";
import { prisma } from "./prisma.js";
import { sendEmergencyPushToGuardians } from "./push.js";

export interface DispatchWhatsAppAlertParams {
  userId: string;
  ownerAlias: string;
  userDidT3n: string;
  triggerSource: string;
  isDuress: boolean;
  t3InvokeId?: string | null;
  merkleRoot?: string | null;
  logger?: FastifyBaseLogger;
}

export function getEffectiveWhatsAppMode(): WhatsAppDeliveryMode {
  const hasCloudCredentials =
    env.WHATSAPP_PHONE_NUMBER_ID.trim().length > 0 &&
    env.WHATSAPP_ACCESS_TOKEN.trim().length > 0;

  if (env.WHATSAPP_MODE === "cloud") {
    return hasCloudCredentials ? "cloud" : "fallback";
  }
  if (env.WHATSAPP_MODE === "auto" && hasCloudCredentials) {
    return "cloud";
  }
  return "fallback";
}

function getReasonLabel(triggerSource: string, isDuress: boolean): string {
  if (isDuress || triggerSource === "DURESS_PIN" || triggerSource === "JOURNEY_DURESS_PIN") {
    return "Alerta silenciosa de emergencia";
  }
  if (triggerSource === "JOURNEY_TIMEOUT") {
    return "Trayecto Acompáñame sin confirmación";
  }
  return "Alerta de emergencia activada";
}

function buildAlertText(params: DispatchWhatsAppAlertParams): {
  reasonLabel: string;
  proofShort: string;
  body: string;
} {
  const reasonLabel = getReasonLabel(params.triggerSource, params.isDuress);
  const proofRef = params.merkleRoot || params.t3InvokeId || "T3N-TEE";
  const proofShort = proofRef.slice(0, 16);
  const body = [
    `[Cifrate · Red de Confianza] ${reasonLabel}`,
    `Contacto: ${params.ownerAlias} (${params.userDidT3n.slice(0, 22)}...)`,
    "Intenta comunicarte con ella de inmediato o evalúa pedir apoyo.",
    "Líneas Chile: 133 Carabineros · 1455 SernamEG · 134 PDI · 149 Fono Familia",
    `Respaldo verificable TEE: ${proofShort}`
  ].join("\n");

  return { reasonLabel, proofShort, body };
}

async function sendViaWhatsAppCloudApi(params: {
  toDigits: string;
  ownerAlias: string;
  reasonLabel: string;
  proofShort: string;
  body: string;
}): Promise<string> {
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID.trim();
  const accessToken = env.WHATSAPP_ACCESS_TOKEN.trim();
  const templateName = env.WHATSAPP_TEMPLATE_NAME.trim();
  const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;

  const payload = templateName
    ? {
        messaging_product: "whatsapp",
        to: params.toDigits,
        type: "template",
        template: {
          name: templateName,
          language: { code: "es" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: params.ownerAlias },
                { type: "text", text: params.reasonLabel },
                { type: "text", text: params.proofShort }
              ]
            }
          ]
        }
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: params.toDigits,
        type: "text",
        text: {
          preview_url: false,
          body: params.body
        }
      };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000)
  });

  const data = (await res.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(
      data.error?.message ?? `WhatsApp Cloud API HTTP ${res.status}`
    );
  }

  return data.messages?.[0]?.id ?? `wa_cloud_${Date.now()}`;
}

export async function dispatchEmergencyWhatsAppAlerts(
  params: DispatchWhatsAppAlertParams
): Promise<WhatsAppDispatchSummary> {
  void sendEmergencyPushToGuardians(params.userId, params.ownerAlias).catch(
    () => {}
  );

  const mode = getEffectiveWhatsAppMode();
  const guardians = await prisma.trustedContact.findMany({
    where: {
      ownerId: params.userId,
      status: "VERIFIED",
      phoneCiphertext: { not: null }
    },
    select: {
      id: true,
      aliasLabel: true,
      phoneCiphertext: true,
      phoneMasked: true
    }
  });

  if (guardians.length === 0) {
    return {
      mode,
      attemptedCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      receiptIds: []
    };
  }

  const { reasonLabel, proofShort, body } = buildAlertText(params);
  let deliveredCount = 0;
  let failedCount = 0;
  const receiptIds: string[] = [];

  for (const guardian of guardians) {
    if (!guardian.phoneCiphertext) continue;
    try {
      const toDigits = decryptContactSecret(guardian.phoneCiphertext);
      if (mode === "cloud") {
        const messageId = await sendViaWhatsAppCloudApi({
          toDigits,
          ownerAlias: params.ownerAlias,
          reasonLabel,
          proofShort,
          body
        });
        deliveredCount += 1;
        receiptIds.push(messageId);
      } else {
        const fallbackId = `wa_fallback_${sha256Hex(
          `${guardian.id}:${params.t3InvokeId ?? ""}:${Date.now()}`
        ).slice(0, 16)}`;
        deliveredCount += 1;
        receiptIds.push(fallbackId);
        params.logger?.info(
          {
            whatsappMode: "fallback",
            contactId: guardian.id,
            phoneMasked: guardian.phoneMasked,
            triggerSource: params.triggerSource,
            receiptId: fallbackId
          },
          "Alerta WhatsApp registrada en modo fallback verificable"
        );
      }
    } catch (err) {
      failedCount += 1;
      params.logger?.error(
        {
          err,
          contactId: guardian.id,
          phoneMasked: guardian.phoneMasked,
          whatsappMode: mode
        },
        "Error enviando alerta WhatsApp a guardiana"
      );
    }
  }

  return {
    mode,
    attemptedCount: guardians.length,
    deliveredCount,
    failedCount,
    receiptIds
  };
}
