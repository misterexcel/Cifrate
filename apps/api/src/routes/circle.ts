import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  AcceptInviteResponse,
  InviteContactResponse,
  InvitePreviewResponse,
  TrustedContactDto
} from "@cifrate/shared";
import { requireAuth } from "../lib/auth-guard.js";
import { sha256Hex } from "../lib/crypto.js";
import { prisma } from "../lib/prisma.js";
import { getT3Gateway } from "../t3/index.js";

const MAX_ACTIVE_CONTACTS = 5;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

const inviteSchema = z.object({
  aliasLabel: z.string().trim().min(2).max(40)
});

const acceptSchema = z.object({
  token: z.string().trim().min(16),
  guardianAlias: z.string().trim().min(2).max(40).optional()
});

export async function circleRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/circle", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const rows = await prisma.trustedContact.findMany({
      where: {
        ownerId: auth.userId,
        status: { not: "REVOKED" }
      },
      orderBy: { createdAt: "desc" }
    });

    const contacts: TrustedContactDto[] = rows.map((row) => ({
      id: row.id,
      aliasLabel: row.aliasLabel,
      contactDidT3n: row.contactDidT3n,
      vcReceiptId: row.vcReceiptId,
      status: row.status,
      inviteExpiresAt: row.inviteExpiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null
    }));

    return reply.code(200).send({ contacts });
  });

  app.post("/api/circle/invite", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = inviteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Etiqueta de contacto inválida"
      });
    }

    const activeCount = await prisma.trustedContact.count({
      where: {
        ownerId: auth.userId,
        status: { in: ["INVITED", "VERIFIED"] }
      }
    });

    if (activeCount >= MAX_ACTIVE_CONTACTS) {
      return reply.code(400).send({
        error: `El Círculo de Confianza admite un máximo de ${MAX_ACTIVE_CONTACTS} guardianas activas`
      });
    }

    const rawToken = randomBytes(24).toString("base64url");
    const tokenHash = sha256Hex(rawToken);
    const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

    const contact = await prisma.trustedContact.create({
      data: {
        ownerId: auth.userId,
        inviteTokenHash: tokenHash,
        inviteExpiresAt,
        aliasLabel: parsed.data.aliasLabel,
        status: "INVITED"
      }
    });

    const response: InviteContactResponse = {
      contactId: contact.id,
      aliasLabel: contact.aliasLabel,
      inviteToken: rawToken,
      invitePath: `/invite?token=${encodeURIComponent(rawToken)}`,
      inviteExpiresAt: contact.inviteExpiresAt.toISOString(),
      status: contact.status
    };

    return reply.code(201).send(response);
  });

  app.get("/api/circle/invite-preview", async (request, reply) => {
    const querySchema = z.object({ token: z.string().min(16) });
    const parsed = querySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Token de invitación inválido" });
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const contact = await prisma.trustedContact.findUnique({
      where: { inviteTokenHash: tokenHash },
      include: { owner: { select: { aliasPublic: true } } }
    });

    if (!contact || contact.status !== "INVITED") {
      return reply.code(404).send({ error: "Invitación no disponible o ya utilizada" });
    }

    if (contact.inviteExpiresAt.getTime() < Date.now()) {
      return reply.code(410).send({ error: "La invitación ha expirado" });
    }

    const preview: InvitePreviewResponse = {
      ownerAlias: contact.owner.aliasPublic,
      aliasLabel: contact.aliasLabel,
      expiresAt: contact.inviteExpiresAt.toISOString()
    };

    return reply.code(200).send(preview);
  });

  app.post("/api/circle/accept", async (request, reply) => {
    const parsed = acceptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Solicitud de aceptación inválida" });
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const contact = await prisma.trustedContact.findUnique({
      where: { inviteTokenHash: tokenHash },
      include: { owner: { select: { id: true, didT3n: true, aliasPublic: true } } }
    });

    if (!contact || contact.status !== "INVITED") {
      return reply.code(404).send({ error: "Invitación no disponible o ya utilizada" });
    }

    if (contact.inviteExpiresAt.getTime() < Date.now()) {
      return reply.code(410).send({ error: "La invitación ha expirado" });
    }

    const t3 = getT3Gateway();
    const guardianLabel = parsed.data.guardianAlias ?? contact.aliasLabel;
    const guardianIdentity = await t3.createIdentity(`guardiana:${guardianLabel}`);
    const credential = await t3.issueGuardianCredential({
      ownerDidT3n: contact.owner.didT3n,
      contactDidT3n: guardianIdentity.didT3n,
      aliasLabel: guardianLabel
    });

    const verifiedAt = new Date();
    const updated = await prisma.trustedContact.update({
      where: { id: contact.id },
      data: {
        contactDidT3n: guardianIdentity.didT3n,
        vcReceiptId: credential.vcReceiptId,
        aliasLabel: guardianLabel,
        status: "VERIFIED",
        verifiedAt
      }
    });

    await prisma.t3TelemetryLog.createMany({
      data: [
        {
          userId: contact.owner.id,
          operation: "CREATE_DID",
          mode: "REAL",
          creditsConsumed: guardianIdentity.creditsConsumed,
          t3ReferenceId: guardianIdentity.didT3n
        },
        {
          userId: contact.owner.id,
          operation: "ISSUE_VC",
          mode: "REAL",
          creditsConsumed: credential.creditsConsumed,
          t3ReferenceId: credential.vcReceiptId
        }
      ]
    });

    const response: AcceptInviteResponse = {
      contactDidT3n: guardianIdentity.didT3n,
      vcReceiptId: credential.vcReceiptId,
      ownerAlias: contact.owner.aliasPublic,
      aliasLabel: updated.aliasLabel,
      status: updated.status
    };

    return reply.code(200).send(response);
  });

  app.delete("/api/circle/:contactId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ contactId: z.string().min(4) });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID de contacto inválido" });
    }

    const existing = await prisma.trustedContact.findFirst({
      where: { id: parsed.data.contactId, ownerId: auth.userId }
    });

    if (!existing) {
      return reply.code(404).send({ error: "Contacto no encontrado" });
    }

    await prisma.trustedContact.update({
      where: { id: existing.id },
      data: { status: "REVOKED" }
    });

    return reply.code(200).send({ revoked: true, contactId: existing.id });
  });
}
