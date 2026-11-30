import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  CamouflagePreset,
  GoogleAuthResponse,
  LinkGoogleResponse,
  RegisterDidResponse,
  UnlockResponse,
  UserProfileResponse
} from "@cifrate/shared";
import { requireAuth } from "../lib/auth-guard.js";
import { hashPin, signSessionToken, verifyPin } from "../lib/crypto.js";
import { verifyGoogleIdToken } from "../lib/google-auth.js";
import { prisma } from "../lib/prisma.js";
import { dispatchEmergencyWhatsAppAlerts } from "../lib/whatsapp.js";
import { getT3Gateway } from "../t3/index.js";

const pinSchema = z
  .string()
  .regex(/^\d{4,8}$/, "El PIN debe tener entre 4 y 8 dígitos numéricos");

const registerSchema = z
  .object({
    aliasPublic: z.string().trim().min(2).max(40).default("Usuaria"),
    normalPin: pinSchema,
    duressPin: pinSchema
  })
  .refine((data) => data.normalPin !== data.duressPin, {
    message: "El PIN de coacción debe ser distinto al PIN normal",
    path: ["duressPin"]
  });

const unlockSchema = z.object({
  didT3n: z.string().trim().min(10),
  pin: pinSchema
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/auth/register-did", async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Datos de registro inválidos"
      });
    }

    const { aliasPublic, normalPin, duressPin } = parsed.data;
    const t3 = getT3Gateway();
    const identity = await t3.createIdentity(aliasPublic);
    const [normalPinHash, duressPinHash] = await Promise.all([
      hashPin(normalPin),
      hashPin(duressPin)
    ]);

    const user = await prisma.user.create({
      data: {
        didT3n: identity.didT3n,
        tenantIdHex: identity.tenantIdHex,
        aliasPublic,
        normalPinHash,
        duressPinHash,
        camouflagePreset: "NONE"
      }
    });

    await prisma.t3TelemetryLog.create({
      data: {
        userId: user.id,
        operation: "CREATE_DID",
        mode: "REAL",
        creditsConsumed: identity.creditsConsumed,
        t3ReferenceId: identity.didT3n
      }
    });

    const sessionToken = await signSessionToken({
      sub: user.id,
      didT3n: user.didT3n,
      isDuress: false
    });

    const response: RegisterDidResponse = {
      userId: user.id,
      didT3n: user.didT3n,
      aliasPublic: user.aliasPublic,
      sessionToken
    };

    return reply.code(201).send(response);
  });

  app.post("/api/auth/unlock", async (request, reply) => {
    const parsed = unlockSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Credenciales inválidas"
      });
    }

    const { didT3n, pin } = parsed.data;
    const user = await prisma.user.findUnique({ where: { didT3n } });
    if (!user) {
      return reply.code(401).send({ error: "Identidad no encontrada" });
    }

    const isDuress = await verifyPin(pin, user.duressPinHash);
    if (isDuress) {
      const t3 = getT3Gateway();
      const invocation = await t3.invokeAgentCommand({
        userDidT3n: user.didT3n,
        action: "notify_circle_silent",
        mode: "REAL",
        isDuress: true,
        triggerSource: "DURESS_PIN"
      });

      await prisma.$transaction([
        prisma.emergencyEvent.create({
          data: {
            userId: user.id,
            mode: "REAL",
            isDuress: true,
            triggerSource: "DURESS_PIN",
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
          triggerSource: "DURESS_PIN",
          isDuress: true,
          t3InvokeId: invocation.t3InvokeId,
          merkleRoot: invocation.merkleRoot,
          logger: request.log
        });
      } catch (err) {
        request.log.error({ err }, "Fallo despacho WhatsApp silencioso en unlock DURESS");
      }

      const decoyResponse: UnlockResponse = { mode: "decoy" };
      return reply.code(200).send(decoyResponse);
    }

    const isNormal = await verifyPin(pin, user.normalPinHash);
    if (!isNormal) {
      return reply.code(401).send({ error: "PIN incorrecto" });
    }

    const sessionToken = await signSessionToken({
      sub: user.id,
      didT3n: user.didT3n,
      isDuress: false
    });

    const response: UnlockResponse = {
      mode: "normal",
      sessionToken,
      aliasPublic: user.aliasPublic
    };
    return reply.code(200).send(response);
  });

  app.get("/api/auth/me", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      include: {
        contacts: {
          where: { status: { not: "REVOKED" } },
          select: { status: true }
        }
      }
    });

    if (!user) {
      return reply.code(404).send({ error: "Usuaria no encontrada" });
    }

    const verifiedContactsCount = user.contacts.filter(
      (c) => c.status === "VERIFIED"
    ).length;

    const profile: UserProfileResponse = {
      id: user.id,
      didT3n: user.didT3n,
      aliasPublic: user.aliasPublic,
      camouflagePreset: user.camouflagePreset,
      contactsCount: user.contacts.length,
      verifiedContactsCount,
      linkedEmailMasked: user.linkedEmailMasked,
      hasGoogleLinked: Boolean(user.googleSubHash),
      createdAt: user.createdAt.toISOString()
    };

    return reply.code(200).send(profile);
  });

  app.post("/api/auth/google", async (request, reply) => {
    const schema = z.object({
      idToken: z.string().min(20),
      aliasPublic: z.string().trim().min(2).max(40).optional(),
      normalPin: pinSchema.optional(),
      duressPin: pinSchema.optional()
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Solicitud de Google inválida"
      });
    }

    let googleUser;
    try {
      googleUser = await verifyGoogleIdToken(parsed.data.idToken);
    } catch (err) {
      return reply.code(401).send({
        error: err instanceof Error ? err.message : "No se pudo verificar token de Google"
      });
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { googleSubHash: googleUser.googleSubHash },
          { emailHash: googleUser.emailHash }
        ]
      }
    });

    if (existing) {
      const sessionToken = await signSessionToken({
        sub: existing.id,
        didT3n: existing.didT3n,
        isDuress: false
      });
      const res: GoogleAuthResponse = {
        status: "authenticated",
        userId: existing.id,
        didT3n: existing.didT3n,
        aliasPublic: existing.aliasPublic,
        linkedEmailMasked: existing.linkedEmailMasked ?? googleUser.emailMasked,
        sessionToken
      };
      return reply.code(200).send(res);
    }

    const { normalPin, duressPin, aliasPublic } = parsed.data;
    if (!normalPin || !duressPin) {
      const needsPins: GoogleAuthResponse = {
        status: "needs_pins",
        suggestedAlias: googleUser.suggestedAlias,
        emailMasked: googleUser.emailMasked
      };
      return reply.code(200).send(needsPins);
    }

    if (normalPin === duressPin) {
      return reply.code(400).send({
        error: "El PIN de coacción debe ser distinto al PIN normal"
      });
    }

    const finalAlias = aliasPublic || googleUser.suggestedAlias;
    const t3 = getT3Gateway();
    const identity = await t3.createIdentity(finalAlias);
    const [normalPinHash, duressPinHash] = await Promise.all([
      hashPin(normalPin),
      hashPin(duressPin)
    ]);

    const user = await prisma.user.create({
      data: {
        didT3n: identity.didT3n,
        tenantIdHex: identity.tenantIdHex,
        aliasPublic: finalAlias,
        normalPinHash,
        duressPinHash,
        camouflagePreset: "NONE",
        googleSubHash: googleUser.googleSubHash,
        emailHash: googleUser.emailHash,
        linkedEmailMasked: googleUser.emailMasked
      }
    });

    await prisma.t3TelemetryLog.create({
      data: {
        userId: user.id,
        operation: "CREATE_DID",
        mode: "REAL",
        creditsConsumed: identity.creditsConsumed,
        t3ReferenceId: identity.didT3n
      }
    });

    const sessionToken = await signSessionToken({
      sub: user.id,
      didT3n: user.didT3n,
      isDuress: false
    });

    const createdRes: GoogleAuthResponse = {
      status: "authenticated",
      userId: user.id,
      didT3n: user.didT3n,
      aliasPublic: user.aliasPublic,
      linkedEmailMasked: googleUser.emailMasked,
      sessionToken
    };
    return reply.code(201).send(createdRes);
  });

  app.post("/api/auth/link-google", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const schema = z.object({ idToken: z.string().min(20) });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Token de Google inválido" });
    }

    let googleUser;
    try {
      googleUser = await verifyGoogleIdToken(parsed.data.idToken);
    } catch (err) {
      return reply.code(401).send({
        error: err instanceof Error ? err.message : "No se pudo verificar Google"
      });
    }

    const conflict = await prisma.user.findFirst({
      where: {
        id: { not: auth.userId },
        OR: [
          { googleSubHash: googleUser.googleSubHash },
          { emailHash: googleUser.emailHash }
        ]
      },
      select: { id: true }
    });

    if (conflict) {
      return reply.code(409).send({
        error: "Este correo de Google ya está asociado a otro did:t3n"
      });
    }

    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        googleSubHash: googleUser.googleSubHash,
        emailHash: googleUser.emailHash,
        linkedEmailMasked: googleUser.emailMasked
      }
    });

    const res: LinkGoogleResponse = {
      linkedEmailMasked: googleUser.emailMasked,
      hasGoogleLinked: true
    };
    return reply.code(200).send(res);
  });

  app.delete("/api/auth/link-google", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        googleSubHash: null,
        emailHash: null,
        linkedEmailMasked: null
      }
    });

    const res: LinkGoogleResponse = {
      linkedEmailMasked: null,
      hasGoogleLinked: false
    };
    return reply.code(200).send(res);
  });

  app.patch("/api/auth/camouflage", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const schema = z.object({
      camouflagePreset: z.enum(["NONE", "CLIMA_SANTIAGO", "CALCULADORA"])
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Preset de camuflaje inválido" });
    }

    const updated = await prisma.user.update({
      where: { id: auth.userId },
      data: { camouflagePreset: parsed.data.camouflagePreset },
      select: { camouflagePreset: true }
    });

    return reply.code(200).send({
      camouflagePreset: updated.camouflagePreset as CamouflagePreset
    });
  });
}
