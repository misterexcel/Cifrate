import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  AlertAudience,
  AlertChannel,
  AlertSeverity,
  CreateSpaceInviteResponse,
  JoinSpacePreviewResponse,
  JoinSpaceResponse,
  MyCredentialsResponse,
  QuickSpaceAlertsResponse,
  SpaceAlertRuleDto,
  SpaceDetailResponse,
  SpaceInviteDto,
  SpaceMemberDto,
  SpaceMemberRole,
  SpacePostDto,
  SpacePostType,
  SpaceSummaryDto,
  SpaceType,
  TriggerSpaceAlertResponse,
  VerifiableCredentialDto,
  VerifyCredentialResponse,
  WhistleblowCaseStatus
} from "@cifrate/shared";
import { optionalAuth, requireAuth } from "../lib/auth-guard.js";
import { hashPin, sha256Hex, signSessionToken } from "../lib/crypto.js";
import { prisma } from "../lib/prisma.js";
import { sendPushToUsers } from "../lib/push.js";
import { dispatchEmergencyWhatsAppAlerts } from "../lib/whatsapp.js";
import { getT3Gateway } from "../t3/index.js";

const SPACE_TEMPLATES: Record<
  SpaceType,
  { maxMembers: number; vcRoleLabel: string; defaultReusable: boolean }
> = {
  PROTECTION: {
    maxMembers: 5,
    vcRoleLabel: "GUARDIANA_AUTORIZADA",
    defaultReusable: false
  },
  FAMILY: {
    maxMembers: 15,
    vcRoleLabel: "MIEMBRO_FAMILIA",
    defaultReusable: false
  },
  NEIGHBORS: {
    maxMembers: 100,
    vcRoleLabel: "VECINO_VERIFICADO",
    defaultReusable: true
  },
  CLUB_DAO: {
    maxMembers: 250,
    vcRoleLabel: "SOCIO_CLUB_DAO",
    defaultReusable: true
  },
  ENTERPRISE: {
    maxMembers: 500,
    vcRoleLabel: "COLABORADOR_VERIFICADO",
    defaultReusable: true
  }
};

const createSpaceSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional(),
  type: z.enum(["PROTECTION", "FAMILY", "NEIGHBORS", "CLUB_DAO", "ENTERPRISE"])
});

const createInviteSchema = z.object({
  maxUses: z.coerce.number().int().min(1).max(500).optional(),
  expiresInHours: z.coerce.number().int().min(1).max(720).optional()
});

const joinSpaceSchema = z.object({
  code: z.string().trim().min(12),
  memberAlias: z.string().trim().min(2).max(40).optional(),
  createAccount: z.boolean().optional(),
  normalPin: z
    .string()
    .regex(/^\d{4,6}$/, "El PIN debe tener entre 4 y 6 dígitos")
    .optional(),
  duressPin: z
    .string()
    .regex(/^\d{4,6}$/, "El PIN de coacción debe tener entre 4 y 6 dígitos")
    .optional()
});

const createPostSchema = z.object({
  type: z.enum([
    "ANNOUNCEMENT",
    "CHECKIN",
    "COMMUNITY_ALERT",
    "MINUTES",
    "POLL",
    "WHISTLEBLOW"
  ]),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(1).max(2000),
  pollOptions: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
  sealInTee: z.boolean().optional(),
  isAnonymous: z.boolean().optional(),
  evidenceRecordId: z.string().min(4).optional()
});

const singleAlertRuleSchema = z.object({
  key: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional(),
  severity: z.enum(["INFO", "URGENT", "CRITICAL"]).optional(),
  channel: z.enum(["PUSH", "WHATSAPP_AND_PUSH"]).optional(),
  audience: z.enum(["ALL_MEMBERS", "ADMINS_ONLY"]).optional(),
  requiresHold: z.boolean().optional(),
  enabled: z.boolean().optional(),
  isPreset: z.boolean().optional()
});

const createAlertsBodySchema = z.union([
  z.object({
    alerts: z.array(singleAlertRuleSchema).min(1).max(10)
  }),
  singleAlertRuleSchema
]);

const updateAlertRuleSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).nullable().optional(),
  severity: z.enum(["INFO", "URGENT", "CRITICAL"]).optional(),
  channel: z.enum(["PUSH", "WHATSAPP_AND_PUSH"]).optional(),
  audience: z.enum(["ALL_MEMBERS", "ADMINS_ONLY"]).optional(),
  requiresHold: z.boolean().optional(),
  enabled: z.boolean().optional()
});

const triggerAlertSchema = z.object({
  mode: z.enum(["REAL", "SIMULATION"]).default("SIMULATION"),
  note: z.string().trim().max(500).optional(),
  evidenceRecordId: z.string().min(4).optional()
});

const voteSchema = z.object({
  option: z.string().trim().min(1).max(80)
});

const updateRoleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"])
});

const updateSpaceSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(240).nullable().optional(),
  maxMembers: z.coerce.number().int().min(2).max(500).optional()
});

const transferOwnerSchema = z.object({
  targetMemberId: z.string().min(4)
});

const updateCaseSchema = z.object({
  caseStatus: z.enum(["RECEIVED", "IN_REVIEW", "RESOLVED"]),
  resolutionNote: z.string().trim().max(1000).optional()
});

function truncateDid(did: string): string {
  return did.length > 22 ? `${did.slice(0, 14)}...${did.slice(-6)}` : did;
}

function parseVotesJson(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

function toPostDto(
  row: {
    id: string;
    spaceId: string;
    authorAlias: string;
    authorDidT3n: string;
    type: SpacePostType;
    title: string;
    body: string;
    pollOptions: string[];
    votesJson: string | null;
    isAnonymous: boolean;
    isConfidential: boolean;
    caseStatus?: WhistleblowCaseStatus | null;
    resolutionNote?: string | null;
    caseUpdatedAt?: Date | null;
    evidenceRecordId?: string | null;
    evidenceSha256?: string | null;
    evidenceMerkleRoot?: string | null;
    t3ReceiptId: string | null;
    merkleRoot: string | null;
    createdAt: Date;
  },
  viewerDidT3n: string
): SpacePostDto {
  const votesMap = parseVotesJson(row.votesJson);
  const pollVotes: Record<string, number> = {};
  for (const opt of row.pollOptions) {
    pollVotes[opt] = 0;
  }
  for (const chosen of Object.values(votesMap)) {
    if (chosen in pollVotes) {
      pollVotes[chosen] = (pollVotes[chosen] ?? 0) + 1;
    }
  }

  return {
    id: row.id,
    spaceId: row.spaceId,
    authorAlias: row.authorAlias,
    authorDidPrefix: row.isAnonymous
      ? "VC Anónimo Verificado"
      : truncateDid(row.authorDidT3n),
    type: row.type,
    title: row.title,
    body: row.body,
    pollOptions: row.pollOptions.length > 0 ? row.pollOptions : undefined,
    pollVotes: row.pollOptions.length > 0 ? pollVotes : undefined,
    myVote: row.type === "POLL" ? (votesMap[viewerDidT3n] ?? null) : undefined,
    isAnonymous: row.isAnonymous,
    isConfidential: row.isConfidential,
    caseStatus: row.caseStatus ?? null,
    resolutionNote: row.resolutionNote ?? null,
    caseUpdatedAt: row.caseUpdatedAt ? row.caseUpdatedAt.toISOString() : null,
    evidenceRecordId: row.evidenceRecordId ?? null,
    evidenceSha256: row.evidenceSha256 ?? null,
    evidenceMerkleRoot: row.evidenceMerkleRoot ?? null,
    t3ReceiptId: row.t3ReceiptId,
    merkleRoot: row.merkleRoot,
    createdAt: row.createdAt.toISOString()
  };
}

function toAlertRuleDto(
  row: {
    id: string;
    spaceId: string;
    key: string;
    title: string;
    description: string | null;
    severity: AlertSeverity;
    channel: AlertChannel;
    audience: AlertAudience;
    requiresHold: boolean;
    enabled: boolean;
    isPreset: boolean;
    createdAt: Date;
  },
  spaceMeta?: { name: string; type: SpaceType }
): SpaceAlertRuleDto {
  return {
    id: row.id,
    spaceId: row.spaceId,
    spaceName: spaceMeta?.name,
    spaceType: spaceMeta?.type,
    key: row.key,
    title: row.title,
    description: row.description,
    severity: row.severity,
    channel: row.channel,
    audience: row.audience,
    requiresHold: row.requiresHold,
    enabled: row.enabled,
    isPreset: row.isPreset,
    createdAt: row.createdAt.toISOString()
  };
}

function canPostInSpace(
  spaceType: SpaceType,
  role: SpaceMemberRole,
  postType: SpacePostType
): boolean {
  const isAdmin = role === "OWNER" || role === "ADMIN";
  if (spaceType === "PROTECTION") {
    return isAdmin && postType === "ANNOUNCEMENT";
  }
  if (spaceType === "FAMILY") {
    return postType === "CHECKIN" || postType === "ANNOUNCEMENT";
  }
  if (spaceType === "NEIGHBORS") {
    return postType === "COMMUNITY_ALERT" || postType === "ANNOUNCEMENT";
  }
  if (spaceType === "ENTERPRISE") {
    if (postType === "WHISTLEBLOW" || postType === "CHECKIN") {
      return true;
    }
    return isAdmin;
  }
  // CLUB_DAO
  return (
    isAdmin &&
    (postType === "ANNOUNCEMENT" || postType === "MINUTES" || postType === "POLL")
  );
}

async function ensureSpaceDid(
  spaceId: string,
  name: string,
  type: SpaceType,
  ownerId: string
): Promise<string | null> {
  const current = await prisma.space.findUnique({
    where: { id: spaceId },
    select: { spaceDidT3n: true }
  });
  if (current?.spaceDidT3n) {
    return current.spaceDidT3n;
  }

  const t3 = getT3Gateway();
  const created = await t3.createIdentity(`space:${type}:${name}`);
  await prisma.$transaction([
    prisma.space.update({
      where: { id: spaceId },
      data: { spaceDidT3n: created.didT3n }
    }),
    prisma.t3TelemetryLog.create({
      data: {
        userId: ownerId,
        operation: "CREATE_DID",
        mode: "REAL",
        creditsConsumed: created.creditsConsumed,
        t3ReferenceId: created.didT3n
      }
    })
  ]);
  return created.didT3n;
}

async function ensureDefaultProtectionSpace(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      contacts: {
        where: { status: "VERIFIED", contactDidT3n: { not: null } }
      }
    }
  });
  if (!user) return;

  let space = await prisma.space.findFirst({
    where: { ownerId: user.id, type: "PROTECTION" }
  });

  if (!space) {
    let spaceDidT3n: string | null = null;
    let didCredits = 0;
    try {
      const t3 = getT3Gateway();
      const idRes = await t3.createIdentity("space:PROTECTION:Mi Espacio de Protección");
      spaceDidT3n = idRes.didT3n;
      didCredits = idRes.creditsConsumed;
    } catch {
      spaceDidT3n = null;
    }

    space = await prisma.space.create({
      data: {
        ownerId: user.id,
        spaceDidT3n,
        name: "Mi Espacio de Protección",
        description: "Círculo principal de resguardo y guardianas verificadas.",
        type: "PROTECTION",
        maxMembers: SPACE_TEMPLATES.PROTECTION.maxMembers
      }
    });

    if (spaceDidT3n) {
      await prisma.t3TelemetryLog.create({
        data: {
          userId: user.id,
          operation: "CREATE_DID",
          mode: "REAL",
          creditsConsumed: didCredits,
          t3ReferenceId: spaceDidT3n
        }
      });
    }
  } else if (!space.spaceDidT3n) {
    try {
      await ensureSpaceDid(space.id, space.name, space.type, user.id);
    } catch {
      // No bloquear carga si T3 está temporalmente no disponible
    }
  }

  await prisma.spaceMember.upsert({
    where: {
      spaceId_memberDidT3n: {
        spaceId: space.id,
        memberDidT3n: user.didT3n
      }
    },
    update: { userId: user.id, role: "OWNER", status: "VERIFIED" },
    create: {
      spaceId: space.id,
      userId: user.id,
      memberDidT3n: user.didT3n,
      aliasLabel: user.aliasPublic,
      role: "OWNER",
      vcRoleLabel: "PROPIETARIA",
      status: "VERIFIED"
    }
  });

  for (const guardian of user.contacts) {
    if (!guardian.contactDidT3n) continue;
    await prisma.spaceMember.upsert({
      where: {
        spaceId_memberDidT3n: {
          spaceId: space.id,
          memberDidT3n: guardian.contactDidT3n
        }
      },
      update: {},
      create: {
        spaceId: space.id,
        memberDidT3n: guardian.contactDidT3n,
        aliasLabel: guardian.aliasLabel,
        role: "MEMBER",
        vcRoleLabel: SPACE_TEMPLATES.PROTECTION.vcRoleLabel,
        vcReceiptId: guardian.vcReceiptId,
        status: "VERIFIED"
      }
    });
  }
}

async function findAccessibleSpace(
  spaceId: string,
  userId: string,
  didT3n: string
) {
  const space = await prisma.space.findUnique({
    where: { id: spaceId },
    include: {
      members: {
        where: { status: { not: "REVOKED" } },
        orderBy: { createdAt: "asc" }
      }
    }
  });
  if (!space) return null;

  const membership = space.members.find(
    (m) => m.userId === userId || m.memberDidT3n === didT3n
  );

  if (space.ownerId !== userId && !membership) {
    return null;
  }

  const myRole: SpaceMemberRole =
    space.ownerId === userId ? "OWNER" : (membership?.role ?? "MEMBER");

  return { space, myRole };
}

export async function spaceRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/spaces", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    await ensureDefaultProtectionSpace(auth.userId);

    const spaces = await prisma.space.findMany({
      where: {
        OR: [
          { ownerId: auth.userId },
          {
            members: {
              some: {
                status: "VERIFIED",
                OR: [{ userId: auth.userId }, { memberDidT3n: auth.didT3n }]
              }
            }
          }
        ]
      },
      include: {
        members: {
          where: { status: "VERIFIED" },
          select: { userId: true, memberDidT3n: true, role: true }
        },
        _count: {
          select: { alertRules: { where: { enabled: true } } }
        }
      },
      orderBy: { createdAt: "asc" }
    });

    for (const sp of spaces) {
      if (!sp.spaceDidT3n && sp.ownerId === auth.userId) {
        try {
          const did = await ensureSpaceDid(sp.id, sp.name, sp.type, sp.ownerId);
          sp.spaceDidT3n = did;
        } catch {
          // Continuar sin interrumpir listado
        }
      }
    }

    const summaries: SpaceSummaryDto[] = spaces.map((sp) => {
      const me = sp.members.find(
        (m) => m.userId === auth.userId || m.memberDidT3n === auth.didT3n
      );
      const myRole: SpaceMemberRole =
        sp.ownerId === auth.userId ? "OWNER" : (me?.role ?? "MEMBER");

      return {
        id: sp.id,
        spaceDidT3n: sp.spaceDidT3n,
        name: sp.name,
        description: sp.description,
        type: sp.type,
        maxMembers: sp.maxMembers,
        vcRoleLabel: SPACE_TEMPLATES[sp.type].vcRoleLabel,
        myRole,
        membersCount: sp.members.length,
        activeAlertsCount: sp._count.alertRules,
        createdAt: sp.createdAt.toISOString()
      };
    });

    return reply.code(200).send({ spaces: summaries });
  });

  app.get("/api/spaces/quick-alerts", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    await ensureDefaultProtectionSpace(auth.userId);

    const rules = await prisma.spaceAlertRule.findMany({
      where: {
        enabled: true,
        space: {
          OR: [
            { ownerId: auth.userId },
            {
              members: {
                some: {
                  status: "VERIFIED",
                  OR: [{ userId: auth.userId }, { memberDidT3n: auth.didT3n }]
                }
              }
            }
          ]
        }
      },
      include: {
        space: { select: { name: true, type: true } }
      },
      orderBy: [{ createdAt: "asc" }],
      take: 24
    });

    const response: QuickSpaceAlertsResponse = {
      alerts: rules.map((r) =>
        toAlertRuleDto(r, { name: r.space.name, type: r.space.type })
      )
    };

    return reply.code(200).send(response);
  });

  app.post("/api/spaces", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = createSpaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Datos de espacio inválidos"
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { aliasPublic: true }
    });
    const tpl = SPACE_TEMPLATES[parsed.data.type];

    const t3 = getT3Gateway();
    const spaceIdentity = await t3.createIdentity(
      `space:${parsed.data.type}:${parsed.data.name}`
    );

    const created = await prisma.$transaction(async (tx) => {
      const space = await tx.space.create({
        data: {
          ownerId: auth.userId,
          spaceDidT3n: spaceIdentity.didT3n,
          name: parsed.data.name,
          description: parsed.data.description?.trim() || null,
          type: parsed.data.type,
          maxMembers: tpl.maxMembers,
          members: {
            create: {
              userId: auth.userId,
              memberDidT3n: auth.didT3n,
              aliasLabel: user?.aliasPublic ?? "Creador",
              role: "OWNER",
              vcRoleLabel: "PROPIETARIO",
              status: "VERIFIED"
            }
          }
        }
      });

      await tx.t3TelemetryLog.create({
        data: {
          userId: auth.userId,
          operation: "CREATE_DID",
          mode: "REAL",
          creditsConsumed: spaceIdentity.creditsConsumed,
          t3ReferenceId: spaceIdentity.didT3n
        }
      });

      return space;
    });

    const summary: SpaceSummaryDto = {
      id: created.id,
      spaceDidT3n: created.spaceDidT3n,
      name: created.name,
      description: created.description,
      type: created.type,
      maxMembers: created.maxMembers,
      vcRoleLabel: tpl.vcRoleLabel,
      myRole: "OWNER",
      membersCount: 1,
      createdAt: created.createdAt.toISOString()
    };

    return reply.code(201).send(summary);
  });

  app.get("/api/spaces/join-preview", async (request, reply) => {
    const querySchema = z.object({ code: z.string().trim().min(12) });
    const parsed = querySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Código de invitación inválido" });
    }

    const codeHash = sha256Hex(parsed.data.code);
    const invite = await prisma.spaceInvite.findUnique({
      where: { codeHash },
      include: {
        space: {
          include: {
            owner: { select: { aliasPublic: true } }
          }
        }
      }
    });

    if (!invite || invite.revoked) {
      return reply
        .code(404)
        .send({ error: "Invitación no disponible o revocada" });
    }
    if (invite.expiresAt.getTime() < Date.now()) {
      return reply.code(410).send({ error: "La invitación ha expirado" });
    }
    if (invite.usesCount >= invite.maxUses) {
      return reply
        .code(410)
        .send({ error: "Esta invitación ya alcanzó el máximo de usos" });
    }

    const preview: JoinSpacePreviewResponse = {
      spaceId: invite.space.id,
      spaceDidT3n: invite.space.spaceDidT3n,
      spaceName: invite.space.name,
      description: invite.space.description,
      spaceType: invite.space.type,
      ownerAlias: invite.space.owner.aliasPublic,
      vcRoleLabel: SPACE_TEMPLATES[invite.space.type].vcRoleLabel,
      remainingUses: Math.max(0, invite.maxUses - invite.usesCount),
      expiresAt: invite.expiresAt.toISOString()
    };

    return reply.code(200).send(preview);
  });

  app.post("/api/spaces/join", async (request, reply) => {
    const parsed = joinSpaceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Solicitud inválida"
      });
    }

    const codeHash = sha256Hex(parsed.data.code);
    const invite = await prisma.spaceInvite.findUnique({
      where: { codeHash },
      include: {
        space: {
          include: {
            owner: { select: { id: true, didT3n: true } },
            members: {
              where: { status: "VERIFIED" },
              select: { id: true, memberDidT3n: true }
            }
          }
        }
      }
    });

    if (!invite || invite.revoked) {
      return reply
        .code(404)
        .send({ error: "Invitación no disponible o revocada" });
    }
    if (invite.expiresAt.getTime() < Date.now()) {
      return reply.code(410).send({ error: "La invitación ha expirado" });
    }
    if (invite.usesCount >= invite.maxUses) {
      return reply
        .code(410)
        .send({ error: "Esta invitación ya alcanzó su límite de usos" });
    }

    const auth = await optionalAuth(request);
    const wantsNewAccount = !auth && Boolean(parsed.data.createAccount);
    if (wantsNewAccount) {
      if (!parsed.data.normalPin) {
        return reply.code(400).send({
          error: "Debes ingresar un PIN normal de 4 a 6 dígitos para crear tu cuenta"
        });
      }
      if (parsed.data.duressPin && parsed.data.duressPin === parsed.data.normalPin) {
        return reply.code(400).send({
          error: "El PIN de coacción debe ser distinto al PIN normal"
        });
      }
    }

    const t3 = getT3Gateway();
    const tpl = SPACE_TEMPLATES[invite.space.type];

    let memberDidT3n: string;
    let tenantIdHex = "";
    let linkedUserId: string | null = null;
    let aliasLabel = parsed.data.memberAlias?.trim() || "Miembro";
    let usedExistingDid = false;
    let createdIdentityCredits = 0;

    if (auth) {
      const existingUser = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { id: true, didT3n: true, aliasPublic: true }
      });
      if (existingUser) {
        memberDidT3n = existingUser.didT3n;
        linkedUserId = existingUser.id;
        aliasLabel = parsed.data.memberAlias?.trim() || existingUser.aliasPublic;
        usedExistingDid = true;
      } else {
        const createdId = await t3.createIdentity(`${tpl.vcRoleLabel}:${aliasLabel}`);
        memberDidT3n = createdId.didT3n;
        tenantIdHex = createdId.tenantIdHex;
        createdIdentityCredits = createdId.creditsConsumed;
      }
    } else {
      const createdId = await t3.createIdentity(`${tpl.vcRoleLabel}:${aliasLabel}`);
      memberDidT3n = createdId.didT3n;
      tenantIdHex = createdId.tenantIdHex;
      createdIdentityCredits = createdId.creditsConsumed;
    }

    const alreadyMember = await prisma.spaceMember.findUnique({
      where: {
        spaceId_memberDidT3n: {
          spaceId: invite.space.id,
          memberDidT3n
        }
      }
    });

    if (alreadyMember && alreadyMember.status === "VERIFIED") {
      const existingRes: JoinSpaceResponse = {
        spaceId: invite.space.id,
        spaceDidT3n: invite.space.spaceDidT3n,
        spaceName: invite.space.name,
        spaceType: invite.space.type,
        memberDidT3n: alreadyMember.memberDidT3n,
        vcRoleLabel: alreadyMember.vcRoleLabel,
        vcReceiptId: alreadyMember.vcReceiptId ?? "vc_existing",
        aliasLabel: alreadyMember.aliasLabel,
        usedExistingDid
      };
      return reply.code(200).send(existingRes);
    }

    if (invite.space.members.length >= invite.space.maxMembers) {
      return reply.code(400).send({
        error: `Este espacio alcanzó su límite de ${invite.space.maxMembers} miembros`
      });
    }

    const issuerDidT3n = invite.space.spaceDidT3n ?? invite.space.owner.didT3n;
    const credential = await t3.issueGuardianCredential({
      ownerDidT3n: issuerDidT3n,
      contactDidT3n: memberDidT3n,
      aliasLabel: `${tpl.vcRoleLabel}:${aliasLabel}`
    });

    let preparedPinHashes: {
      normalPinHash: string;
      duressPinHash: string;
    } | null = null;
    if (wantsNewAccount && parsed.data.normalPin) {
      let effectiveDuress = parsed.data.duressPin;
      if (!effectiveDuress) {
        do {
          effectiveDuress = String(Math.floor(100000 + Math.random() * 900000));
        } while (effectiveDuress === parsed.data.normalPin);
      }
      const [normalPinHash, duressPinHash] = await Promise.all([
        hashPin(parsed.data.normalPin),
        hashPin(effectiveDuress)
      ]);
      preparedPinHashes = { normalPinHash, duressPinHash };
    }

    let accountCreated = false;
    let sessionToken: string | null = null;

    await prisma.$transaction(async (tx) => {
      if (preparedPinHashes) {
        const createdUser = await tx.user.create({
          data: {
            didT3n: memberDidT3n,
            tenantIdHex: tenantIdHex || "0x0",
            aliasPublic: aliasLabel,
            normalPinHash: preparedPinHashes.normalPinHash,
            duressPinHash: preparedPinHashes.duressPinHash,
            camouflagePreset: "NONE"
          }
        });
        linkedUserId = createdUser.id;
        accountCreated = true;
      }

      await tx.spaceMember.upsert({
        where: {
          spaceId_memberDidT3n: {
            spaceId: invite.space.id,
            memberDidT3n
          }
        },
        update: {
          userId: linkedUserId,
          aliasLabel,
          vcRoleLabel: tpl.vcRoleLabel,
          vcReceiptId: credential.vcReceiptId,
          status: "VERIFIED"
        },
        create: {
          spaceId: invite.space.id,
          userId: linkedUserId,
          memberDidT3n,
          aliasLabel,
          role: "MEMBER",
          vcRoleLabel: tpl.vcRoleLabel,
          vcReceiptId: credential.vcReceiptId,
          status: "VERIFIED"
        }
      });

      await tx.spaceInvite.update({
        where: { id: invite.id },
        data: { usesCount: { increment: 1 } }
      });

      const logs: Array<{
        userId: string | null;
        operation: string;
        mode: "REAL";
        creditsConsumed: number;
        t3ReferenceId: string;
      }> = [];

      if (!usedExistingDid) {
        logs.push({
          userId: linkedUserId ?? invite.space.owner.id,
          operation: "CREATE_DID",
          mode: "REAL",
          creditsConsumed: createdIdentityCredits,
          t3ReferenceId: memberDidT3n
        });
      }

      logs.push({
        userId: invite.space.owner.id,
        operation: "ISSUE_VC",
        mode: "REAL",
        creditsConsumed: credential.creditsConsumed,
        t3ReferenceId: credential.vcReceiptId
      });

      await tx.t3TelemetryLog.createMany({ data: logs });
    });

    if (accountCreated && linkedUserId) {
      sessionToken = await signSessionToken({
        sub: linkedUserId,
        didT3n: memberDidT3n,
        isDuress: false
      });
    }

    const response: JoinSpaceResponse = {
      spaceId: invite.space.id,
      spaceDidT3n: invite.space.spaceDidT3n,
      spaceName: invite.space.name,
      spaceType: invite.space.type,
      memberDidT3n,
      vcRoleLabel: tpl.vcRoleLabel,
      vcReceiptId: credential.vcReceiptId,
      aliasLabel,
      usedExistingDid,
      accountCreated,
      sessionToken
    };

    return reply.code(200).send(response);
  });

  app.get("/api/spaces/my-credentials", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    await ensureDefaultProtectionSpace(auth.userId);

    const [user, memberships] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.userId },
        select: { aliasPublic: true }
      }),
      prisma.spaceMember.findMany({
        where: {
          OR: [{ userId: auth.userId }, { memberDidT3n: auth.didT3n }]
        },
        orderBy: { createdAt: "desc" },
        include: {
          space: {
            select: {
              id: true,
              name: true,
              type: true,
              spaceDidT3n: true,
              ownerId: true
            }
          }
        }
      })
    ]);

    const seenIds = new Set<string>();
    const credentials: VerifiableCredentialDto[] = [];

    for (const m of memberships) {
      if (seenIds.has(m.id)) continue;
      seenIds.add(m.id);

      let spaceDidT3n = m.space.spaceDidT3n;
      if (!spaceDidT3n) {
        try {
          spaceDidT3n = await ensureSpaceDid(
            m.space.id,
            m.space.name,
            m.space.type,
            m.space.ownerId
          );
        } catch {
          spaceDidT3n = null;
        }
      }

      credentials.push({
        id: m.id,
        vcReceiptId: m.vcReceiptId,
        vcRoleLabel: m.vcRoleLabel,
        role: m.role,
        status: m.status,
        holderDidT3n: m.memberDidT3n,
        holderAlias: m.aliasLabel,
        issuerSpaceId: m.space.id,
        issuerSpaceName: m.space.name,
        issuerSpaceType: m.space.type,
        issuerSpaceDidT3n: spaceDidT3n,
        issuedAt: m.createdAt.toISOString()
      });
    }

    const payload: MyCredentialsResponse = {
      holderDidT3n: auth.didT3n,
      holderAlias: user?.aliasPublic ?? "Usuaria Cifrate",
      credentials
    };

    return reply.code(200).send(payload);
  });

  app.get("/api/spaces/verify-credential", async (request, reply) => {
    const querySchema = z.object({
      vc: z.string().optional(),
      spaceDid: z.string().optional()
    });
    const parsed = querySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Parámetros inválidos" });
    }

    const vc = parsed.data.vc?.trim() ?? "";
    const spaceDid = parsed.data.spaceDid?.trim() ?? "";
    if (!vc && !spaceDid) {
      return reply.code(400).send({ error: "Debes proporcionar vc o spaceDid" });
    }

    if (vc) {
      const member = await prisma.spaceMember.findFirst({
        where: { vcReceiptId: vc },
        include: { space: true }
      });

      if (!member) {
        const res: VerifyCredentialResponse = { verified: false };
        return reply.code(200).send(res);
      }

      let issuerSpaceDidT3n = member.space.spaceDidT3n;
      if (!issuerSpaceDidT3n) {
        try {
          issuerSpaceDidT3n = await ensureSpaceDid(
            member.space.id,
            member.space.name,
            member.space.type,
            member.space.ownerId
          );
        } catch {
          issuerSpaceDidT3n = null;
        }
      }

      const res: VerifyCredentialResponse = {
        verified: member.status === "VERIFIED",
        status: member.status,
        vcReceiptId: member.vcReceiptId ?? vc,
        vcRoleLabel: member.vcRoleLabel,
        role: member.role,
        holderDidPrefix: truncateDid(member.memberDidT3n),
        issuerSpaceName: member.space.name,
        issuerSpaceType: member.space.type,
        issuerSpaceDidT3n,
        issuedAt: member.createdAt.toISOString()
      };
      return reply.code(200).send(res);
    }

    const space = await prisma.space.findUnique({
      where: { spaceDidT3n: spaceDid },
      include: {
        _count: {
          select: { members: { where: { status: "VERIFIED" } } }
        }
      }
    });

    if (!space) {
      const res: VerifyCredentialResponse = { verified: false };
      return reply.code(200).send(res);
    }

    const res: VerifyCredentialResponse = {
      verified: true,
      spaceResolved: true,
      issuerSpaceName: space.name,
      issuerSpaceType: space.type,
      issuerSpaceDidT3n: space.spaceDidT3n,
      vcRoleLabel: SPACE_TEMPLATES[space.type].vcRoleLabel,
      activeMembersCount: space._count.members,
      issuedAt: space.createdAt.toISOString()
    };
    return reply.code(200).send(res);
  });

  app.get("/api/spaces/:spaceId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID de espacio inválido" });
    }

    const found = await findAccessibleSpace(
      parsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }

    const { space, myRole } = found;
    const isAdmin = myRole === "OWNER" || myRole === "ADMIN";

    const [invites, posts, alertRules] = await Promise.all([
      isAdmin
        ? prisma.spaceInvite.findMany({
            where: { spaceId: space.id, revoked: false },
            orderBy: { createdAt: "desc" },
            take: 10
          })
        : Promise.resolve([]),
      prisma.spacePost.findMany({
        where: isAdmin
          ? { spaceId: space.id }
          : {
              spaceId: space.id,
              OR: [
                { isConfidential: false },
                { isConfidential: true, authorUserId: auth.userId }
              ]
            },
        orderBy: { createdAt: "desc" },
        take: 40
      }),
      prisma.spaceAlertRule.findMany({
        where: { spaceId: space.id },
        orderBy: { createdAt: "asc" }
      })
    ]);

    const verifiedMembers = space.members.filter((m) => m.status === "VERIFIED");

    const membersDto: SpaceMemberDto[] = verifiedMembers.map((m) => ({
      id: m.id,
      userId: m.userId,
      memberDidT3n: m.memberDidT3n,
      aliasLabel: m.aliasLabel,
      role: m.role,
      vcRoleLabel: m.vcRoleLabel,
      vcReceiptId: m.vcReceiptId,
      status: m.status,
      joinedAt: m.createdAt.toISOString()
    }));

    const invitesDto: SpaceInviteDto[] = invites.map((inv) => ({
      id: inv.id,
      maxUses: inv.maxUses,
      usesCount: inv.usesCount,
      expiresAt: inv.expiresAt.toISOString(),
      isReusable: inv.maxUses > 1,
      createdAt: inv.createdAt.toISOString()
    }));

    const detail: SpaceDetailResponse = {
      space: {
        id: space.id,
        spaceDidT3n: space.spaceDidT3n,
        name: space.name,
        description: space.description,
        type: space.type,
        maxMembers: space.maxMembers,
        vcRoleLabel: SPACE_TEMPLATES[space.type].vcRoleLabel,
        myRole,
        membersCount: verifiedMembers.length,
        activeAlertsCount: alertRules.filter((r) => r.enabled).length,
        createdAt: space.createdAt.toISOString()
      },
      members: membersDto,
      invites: invitesDto,
      posts: posts.map((p) => toPostDto(p, auth.didT3n)),
      alertRules: alertRules.map((r) =>
        toAlertRuleDto(r, { name: space.name, type: space.type })
      )
    };

    return reply.code(200).send(detail);
  });

  app.post("/api/spaces/:spaceId/invites", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = createInviteSchema.safeParse(request.body ?? {});
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({ error: "Solicitud de invitación inválida" });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply
        .code(403)
        .send({ error: "Solo administradores pueden generar invitaciones" });
    }

    const tpl = SPACE_TEMPLATES[found.space.type];
    const requestedUses = bParsed.data.maxUses ?? (tpl.defaultReusable ? 25 : 1);
    const maxUses =
      found.space.type === "PROTECTION"
        ? 1
        : Math.min(requestedUses, found.space.maxMembers);
    const expiresInHours =
      bParsed.data.expiresInHours ?? (tpl.defaultReusable ? 168 : 24);
    const expiresAt = new Date(Date.now() + expiresInHours * 3600_000);

    const rawCode = randomBytes(18).toString("base64url");
    const codeHash = sha256Hex(rawCode);

    const invite = await prisma.spaceInvite.create({
      data: {
        spaceId: found.space.id,
        createdByUserId: auth.userId,
        codeHash,
        maxUses,
        expiresAt
      }
    });

    const res: CreateSpaceInviteResponse = {
      inviteId: invite.id,
      inviteCode: rawCode,
      invitePath: `/join?code=${encodeURIComponent(rawCode)}`,
      maxUses: invite.maxUses,
      expiresAt: invite.expiresAt.toISOString(),
      isReusable: invite.maxUses > 1
    };

    return reply.code(201).send(res);
  });

  app.post("/api/spaces/:spaceId/posts", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = createPostSchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({
        error: bParsed.success
          ? "ID de espacio inválido"
          : bParsed.error.issues[0]?.message ?? "Publicación inválida"
      });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }

    if (!canPostInSpace(found.space.type, found.myRole, bParsed.data.type)) {
      return reply.code(403).send({
        error: "Tu rol o el tipo de espacio no permite este tipo de publicación"
      });
    }

    const pollOptions =
      bParsed.data.type === "POLL"
        ? (bParsed.data.pollOptions ?? []).filter((o) => o.trim().length > 0)
        : [];
    if (bParsed.data.type === "POLL" && pollOptions.length < 2) {
      return reply.code(400).send({
        error: "Una votación requiere al menos 2 opciones"
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { aliasPublic: true }
    });

    const isWhistleblow = bParsed.data.type === "WHISTLEBLOW";
    const isConfidential = isWhistleblow;
    const isAnonymous = isWhistleblow && Boolean(bParsed.data.isAnonymous);

    const shouldSealInTee =
      Boolean(bParsed.data.sealInTee) ||
      bParsed.data.type === "MINUTES" ||
      bParsed.data.type === "COMMUNITY_ALERT" ||
      bParsed.data.type === "POLL" ||
      isWhistleblow;

    let t3ReceiptId: string | null = null;
    let merkleRoot: string | null = null;
    let creditsConsumed = 0;

    if (shouldSealInTee) {
      const t3 = getT3Gateway();
      const teeActorDid = isAnonymous
        ? (found.space.spaceDidT3n ?? auth.didT3n)
        : auth.didT3n;
      const invocation = await t3.invokeAgentCommand({
        userDidT3n: teeActorDid,
        action: `space_${bParsed.data.type.toLowerCase()}`,
        mode: "REAL",
        isDuress: false,
        triggerSource: isWhistleblow ? "ENTERPRISE_WHISTLEBLOW" : "SPACE_POST"
      });
      t3ReceiptId = invocation.t3InvokeId;
      merkleRoot = invocation.merkleRoot;
      creditsConsumed = invocation.creditsConsumed;
    }

    const storedAuthorUserId = isAnonymous ? null : auth.userId;
    const storedAuthorAlias = isAnonymous
      ? "Anónimo Verificado (VC)"
      : (user?.aliasPublic ?? "Miembro");
    const storedAuthorDid = isAnonymous
      ? `anon_vc_${sha256Hex(
          `${found.space.id}:${auth.didT3n}:${randomBytes(8).toString("hex")}`
        ).slice(0, 20)}`
      : auth.didT3n;

    let linkedEvidence: {
      id: string;
      ciphertextHashSha256: string;
      merkleRoot: string | null;
    } | null = null;
    if (bParsed.data.evidenceRecordId) {
      linkedEvidence = await prisma.evidenceRecord.findFirst({
        where: { id: bParsed.data.evidenceRecordId, userId: auth.userId },
        select: { id: true, ciphertextHashSha256: true, merkleRoot: true }
      });
    }

    const post = await prisma.$transaction(async (tx) => {
      const created = await tx.spacePost.create({
        data: {
          spaceId: found.space.id,
          authorUserId: storedAuthorUserId,
          authorAlias: storedAuthorAlias,
          authorDidT3n: storedAuthorDid,
          type: bParsed.data.type,
          title: bParsed.data.title,
          body: bParsed.data.body,
          pollOptions,
          votesJson: bParsed.data.type === "POLL" ? "{}" : null,
          isAnonymous,
          isConfidential,
          caseStatus: isWhistleblow ? "RECEIVED" : null,
          evidenceRecordId: linkedEvidence?.id ?? null,
          evidenceSha256: linkedEvidence?.ciphertextHashSha256 ?? null,
          evidenceMerkleRoot: linkedEvidence?.merkleRoot ?? null,
          t3ReceiptId,
          merkleRoot
        }
      });

      if (shouldSealInTee && t3ReceiptId) {
        await tx.t3TelemetryLog.create({
          data: {
            userId: isAnonymous ? found.space.ownerId : auth.userId,
            operation: "INVOKE",
            mode: "REAL",
            creditsConsumed,
            t3ReferenceId: t3ReceiptId
          }
        });
      }

      return created;
    });

    if (bParsed.data.type === "WHISTLEBLOW") {
      const adminUserIds = found.space.members
        .filter(
          (m) =>
            m.status === "VERIFIED" &&
            (m.role === "OWNER" || m.role === "ADMIN") &&
            m.userId &&
            m.userId !== auth.userId
        )
        .map((m) => m.userId as string);
      void sendPushToUsers(adminUserIds, {
        title: "Cifrate · Aviso confidencial",
        body: "Se recibió un nuevo reporte confidencial en tu canal de cumplimiento.",
        url: `/vault/spaces?id=${encodeURIComponent(found.space.id)}`,
        tag: `cifrate-whistle-${found.space.id}`
      });
    } else if (
      bParsed.data.type === "COMMUNITY_ALERT" ||
      bParsed.data.type === "CHECKIN"
    ) {
      const memberUserIds = found.space.members
        .filter(
          (m) => m.status === "VERIFIED" && m.userId && m.userId !== auth.userId
        )
        .map((m) => m.userId as string);
      void sendPushToUsers(memberUserIds, {
        title: `Cifrate · ${found.space.name}`,
        body: bParsed.data.title.slice(0, 100),
        url: `/vault/spaces?id=${encodeURIComponent(found.space.id)}`,
        tag: `cifrate-space-${found.space.id}`
      });
    }

    return reply.code(201).send(toPostDto(post, auth.didT3n));
  });

  app.post("/api/spaces/:spaceId/posts/:postId/vote", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({
      spaceId: z.string().min(4),
      postId: z.string().min(4)
    });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = voteSchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({ error: "Voto inválido" });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }

    const post = await prisma.spacePost.findFirst({
      where: { id: pParsed.data.postId, spaceId: found.space.id }
    });
    if (!post || post.type !== "POLL") {
      return reply.code(404).send({ error: "Votación no encontrada" });
    }

    if (!post.pollOptions.includes(bParsed.data.option)) {
      return reply.code(400).send({ error: "Opción de voto no válida" });
    }

    const votes = parseVotesJson(post.votesJson);
    votes[auth.didT3n] = bParsed.data.option;

    const updated = await prisma.spacePost.update({
      where: { id: post.id },
      data: { votesJson: JSON.stringify(votes) }
    });

    return reply.code(200).send(toPostDto(updated, auth.didT3n));
  });

  app.patch(
    "/api/spaces/:spaceId/members/:memberId/role",
    async (request, reply) => {
      const auth = await requireAuth(request, reply);
      if (!auth) return;

      const paramsSchema = z.object({
        spaceId: z.string().min(4),
        memberId: z.string().min(4)
      });
      const pParsed = paramsSchema.safeParse(request.params);
      const bParsed = updateRoleSchema.safeParse(request.body);
      if (!pParsed.success || !bParsed.success) {
        return reply.code(400).send({ error: "Solicitud de rol inválida" });
      }

      const found = await findAccessibleSpace(
        pParsed.data.spaceId,
        auth.userId,
        auth.didT3n
      );
      if (!found) {
        return reply.code(404).send({ error: "Espacio no encontrado" });
      }
      if (found.myRole !== "OWNER") {
        return reply.code(403).send({
          error: "Solo el propietario del Espacio puede asignar administradores"
        });
      }

      const member = await prisma.spaceMember.findFirst({
        where: {
          id: pParsed.data.memberId,
          spaceId: found.space.id,
          status: "VERIFIED"
        }
      });
      if (!member) {
        return reply.code(404).send({ error: "Miembro no encontrado" });
      }
      if (member.role === "OWNER") {
        return reply
          .code(400)
          .send({ error: "No puedes modificar el rol del propietario" });
      }

      const updated = await prisma.spaceMember.update({
        where: { id: member.id },
        data: { role: bParsed.data.role }
      });

      const dto: SpaceMemberDto = {
        id: updated.id,
        userId: updated.userId,
        memberDidT3n: updated.memberDidT3n,
        aliasLabel: updated.aliasLabel,
        role: updated.role,
        vcRoleLabel: updated.vcRoleLabel,
        vcReceiptId: updated.vcReceiptId,
        status: updated.status,
        joinedAt: updated.createdAt.toISOString()
      };

      return reply.code(200).send(dto);
    }
  );

  app.delete("/api/spaces/:spaceId/members/:memberId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({
      spaceId: z.string().min(4),
      memberId: z.string().min(4)
    });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Parámetros inválidos" });
    }

    const found = await findAccessibleSpace(
      parsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply
        .code(403)
        .send({ error: "Solo administradores pueden revocar miembros" });
    }

    const member = await prisma.spaceMember.findFirst({
      where: { id: parsed.data.memberId, spaceId: found.space.id }
    });
    if (!member) {
      return reply.code(404).send({ error: "Miembro no encontrado" });
    }
    if (member.role === "OWNER") {
      return reply
        .code(400)
        .send({ error: "No puedes revocar al propietario del espacio" });
    }

    await prisma.spaceMember.update({
      where: { id: member.id },
      data: { status: "REVOKED" }
    });

    return reply.code(200).send({ revoked: true, memberId: member.id });
  });

  app.patch("/api/spaces/:spaceId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = updateSpaceSchema.safeParse(request.body ?? {});
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({
        error: bParsed.success
          ? "ID de espacio inválido"
          : bParsed.error.issues[0]?.message ?? "Datos inválidos"
      });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER") {
      return reply.code(403).send({
        error: "Solo el propietario del Espacio puede modificar su configuración"
      });
    }

    const verifiedCount = found.space.members.filter(
      (m) => m.status === "VERIFIED"
    ).length;
    const templateMax = SPACE_TEMPLATES[found.space.type].maxMembers;
    let nextMaxMembers = found.space.maxMembers;

    if (typeof bParsed.data.maxMembers === "number") {
      if (bParsed.data.maxMembers > templateMax) {
        return reply.code(400).send({
          error: `El límite máximo para ${found.space.type} es ${templateMax} miembros`
        });
      }
      if (bParsed.data.maxMembers < verifiedCount) {
        return reply.code(400).send({
          error: `Ya existen ${verifiedCount} miembros verificados en este espacio`
        });
      }
      nextMaxMembers = bParsed.data.maxMembers;
    }

    const nextDescription =
      bParsed.data.description === undefined
        ? found.space.description
        : bParsed.data.description?.trim() || null;

    const updated = await prisma.space.update({
      where: { id: found.space.id },
      data: {
        name: bParsed.data.name ?? found.space.name,
        description: nextDescription,
        maxMembers: nextMaxMembers
      }
    });

    const summary: SpaceSummaryDto = {
      id: updated.id,
      spaceDidT3n: updated.spaceDidT3n,
      name: updated.name,
      description: updated.description,
      type: updated.type,
      maxMembers: updated.maxMembers,
      vcRoleLabel: SPACE_TEMPLATES[updated.type].vcRoleLabel,
      myRole: "OWNER",
      membersCount: verifiedCount,
      createdAt: updated.createdAt.toISOString()
    };

    return reply.code(200).send(summary);
  });

  app.delete("/api/spaces/:spaceId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID de espacio inválido" });
    }

    const found = await findAccessibleSpace(
      parsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER") {
      return reply.code(403).send({
        error: "Solo el propietario puede eliminar el Espacio"
      });
    }
    if (found.space.type === "PROTECTION") {
      return reply.code(400).send({
        error: "No puedes eliminar tu Espacio de Protección principal"
      });
    }

    await prisma.space.delete({ where: { id: found.space.id } });
    return reply.code(200).send({ deleted: true, spaceId: found.space.id });
  });

  app.post("/api/spaces/:spaceId/transfer-owner", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = transferOwnerSchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({ error: "Solicitud de transferencia inválida" });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER") {
      return reply.code(403).send({
        error: "Solo el propietario actual puede transferir la propiedad"
      });
    }

    const target = await prisma.spaceMember.findFirst({
      where: {
        id: bParsed.data.targetMemberId,
        spaceId: found.space.id,
        status: "VERIFIED",
        role: "ADMIN"
      }
    });
    if (!target) {
      return reply.code(404).send({
        error: "El miembro destino debe existir, estar verificado y tener rol ADMIN"
      });
    }
    if (!target.userId) {
      return reply.code(400).send({
        error:
          "El administrador debe tener una cuenta Cifrate activa para recibir la propiedad"
      });
    }

    const newOwnerUserId = target.userId;
    await prisma.$transaction([
      prisma.space.update({
        where: { id: found.space.id },
        data: { ownerId: newOwnerUserId }
      }),
      prisma.spaceMember.update({
        where: { id: target.id },
        data: { role: "OWNER" }
      }),
      prisma.spaceMember.updateMany({
        where: {
          spaceId: found.space.id,
          userId: auth.userId,
          id: { not: target.id }
        },
        data: { role: "ADMIN" }
      })
    ]);

    return reply.code(200).send({
      transferred: true,
      newOwnerUserId
    });
  });

  app.delete("/api/spaces/:spaceId/invites/:inviteId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({
      spaceId: z.string().min(4),
      inviteId: z.string().min(4)
    });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Parámetros inválidos" });
    }

    const found = await findAccessibleSpace(
      parsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply.code(403).send({
        error: "Solo administradores pueden revocar invitaciones"
      });
    }

    const invite = await prisma.spaceInvite.findFirst({
      where: { id: parsed.data.inviteId, spaceId: found.space.id }
    });
    if (!invite) {
      return reply.code(404).send({ error: "Invitación no encontrada" });
    }

    await prisma.spaceInvite.update({
      where: { id: invite.id },
      data: { revoked: true }
    });

    return reply.code(200).send({ revoked: true, inviteId: invite.id });
  });

  app.patch(
    "/api/spaces/:spaceId/posts/:postId/case",
    async (request, reply) => {
      const auth = await requireAuth(request, reply);
      if (!auth) return;

      const paramsSchema = z.object({
        spaceId: z.string().min(4),
        postId: z.string().min(4)
      });
      const pParsed = paramsSchema.safeParse(request.params);
      const bParsed = updateCaseSchema.safeParse(request.body);
      if (!pParsed.success || !bParsed.success) {
        return reply.code(400).send({ error: "Actualización de caso inválida" });
      }

      const found = await findAccessibleSpace(
        pParsed.data.spaceId,
        auth.userId,
        auth.didT3n
      );
      if (!found) {
        return reply.code(404).send({ error: "Espacio no encontrado" });
      }
      if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
        return reply.code(403).send({
          error: "Solo OWNER o ADMIN pueden gestionar casos confidenciales"
        });
      }

      const post = await prisma.spacePost.findFirst({
        where: { id: pParsed.data.postId, spaceId: found.space.id }
      });
      if (!post || post.type !== "WHISTLEBLOW") {
        return reply.code(404).send({ error: "Caso confidencial no encontrado" });
      }

      const t3 = getT3Gateway();
      const invocation = await t3.invokeAgentCommand({
        userDidT3n: found.space.spaceDidT3n ?? auth.didT3n,
        action: "space_whistleblow_case_update",
        mode: "REAL",
        isDuress: false,
        triggerSource: "ENTERPRISE_WHISTLEBLOW"
      });

      const nextNote = bParsed.data.resolutionNote?.trim() || null;

      const [updated] = await prisma.$transaction([
        prisma.spacePost.update({
          where: { id: post.id },
          data: {
            caseStatus: bParsed.data.caseStatus,
            resolutionNote: nextNote,
            caseUpdatedAt: new Date()
          }
        }),
        prisma.t3TelemetryLog.create({
          data: {
            userId: auth.userId,
            operation: "INVOKE",
            mode: "REAL",
            creditsConsumed: invocation.creditsConsumed,
            t3ReferenceId: invocation.t3InvokeId
          }
        })
      ]);

      if (!post.isAnonymous && post.authorUserId && post.authorUserId !== auth.userId) {
        void sendPushToUsers([post.authorUserId], {
          title: "Cifrate · Actualización de caso",
          body: "Tu reporte confidencial tiene una nueva actualización de estado.",
          url: `/vault/spaces?id=${encodeURIComponent(found.space.id)}`,
          tag: `cifrate-case-${post.id}`
        });
      }

      return reply.code(200).send(toPostDto(updated, auth.didT3n));
    }
  );

  app.post("/api/spaces/:spaceId/alerts", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ spaceId: z.string().min(4) });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = createAlertsBodySchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({
        error: bParsed.success
          ? "ID de espacio inválido"
          : bParsed.error.issues[0]?.message ?? "Datos de alerta inválidos"
      });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply.code(403).send({
        error: "Solo OWNER o ADMIN pueden configurar alertas del espacio"
      });
    }

    const items = "alerts" in bParsed.data ? bParsed.data.alerts : [bParsed.data];
    const existingCount = await prisma.spaceAlertRule.count({
      where: { spaceId: found.space.id }
    });
    if (existingCount + items.length > 12) {
      return reply
        .code(400)
        .send({ error: "Máximo 12 reglas de alerta por espacio" });
    }

    const createdRules = await prisma.$transaction(
      items.map((item) =>
        prisma.spaceAlertRule.create({
          data: {
            spaceId: found.space.id,
            key: item.key ?? "custom",
            title: item.title,
            description: item.description?.trim() || null,
            severity: item.severity ?? "URGENT",
            channel:
              found.space.type === "PROTECTION"
                ? (item.channel ?? "WHATSAPP_AND_PUSH")
                : (item.channel ?? "PUSH"),
            audience: item.audience ?? "ALL_MEMBERS",
            requiresHold:
              item.requiresHold ?? (item.severity === "CRITICAL"),
            enabled: item.enabled ?? true,
            isPreset: item.isPreset ?? false
          }
        })
      )
    );

    const dtos = createdRules.map((r) =>
      toAlertRuleDto(r, { name: found.space.name, type: found.space.type })
    );

    return reply.code(201).send({ alertRules: dtos });
  });

  app.patch("/api/spaces/:spaceId/alerts/:alertId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({
      spaceId: z.string().min(4),
      alertId: z.string().min(4)
    });
    const pParsed = paramsSchema.safeParse(request.params);
    const bParsed = updateAlertRuleSchema.safeParse(request.body);
    if (!pParsed.success || !bParsed.success) {
      return reply.code(400).send({ error: "Datos inválidos" });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply.code(403).send({
        error: "Solo OWNER o ADMIN pueden modificar alertas del espacio"
      });
    }

    const existing = await prisma.spaceAlertRule.findFirst({
      where: { id: pParsed.data.alertId, spaceId: found.space.id }
    });
    if (!existing) {
      return reply.code(404).send({ error: "Regla de alerta no encontrada" });
    }

    const updated = await prisma.spaceAlertRule.update({
      where: { id: existing.id },
      data: {
        title: bParsed.data.title ?? existing.title,
        description:
          bParsed.data.description !== undefined
            ? bParsed.data.description
            : existing.description,
        severity: bParsed.data.severity ?? existing.severity,
        channel: bParsed.data.channel ?? existing.channel,
        audience: bParsed.data.audience ?? existing.audience,
        requiresHold: bParsed.data.requiresHold ?? existing.requiresHold,
        enabled: bParsed.data.enabled ?? existing.enabled
      }
    });

    return reply
      .code(200)
      .send(
        toAlertRuleDto(updated, {
          name: found.space.name,
          type: found.space.type
        })
      );
  });

  app.delete("/api/spaces/:spaceId/alerts/:alertId", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({
      spaceId: z.string().min(4),
      alertId: z.string().min(4)
    });
    const pParsed = paramsSchema.safeParse(request.params);
    if (!pParsed.success) {
      return reply.code(400).send({ error: "Parámetros inválidos" });
    }

    const found = await findAccessibleSpace(
      pParsed.data.spaceId,
      auth.userId,
      auth.didT3n
    );
    if (!found) {
      return reply.code(404).send({ error: "Espacio no encontrado" });
    }
    if (found.myRole !== "OWNER" && found.myRole !== "ADMIN") {
      return reply.code(403).send({
        error: "Solo OWNER o ADMIN pueden eliminar alertas del espacio"
      });
    }

    const deleted = await prisma.spaceAlertRule.deleteMany({
      where: { id: pParsed.data.alertId, spaceId: found.space.id }
    });
    if (deleted.count === 0) {
      return reply.code(404).send({ error: "Regla de alerta no encontrada" });
    }

    return reply.code(200).send({ deleted: true });
  });

  app.post(
    "/api/spaces/:spaceId/alerts/:alertId/trigger",
    async (request, reply) => {
      const auth = await requireAuth(request, reply);
      if (!auth) return;

      const paramsSchema = z.object({
        spaceId: z.string().min(4),
        alertId: z.string().min(4)
      });
      const pParsed = paramsSchema.safeParse(request.params);
      const bParsed = triggerAlertSchema.safeParse(request.body ?? {});
      if (!pParsed.success || !bParsed.success) {
        return reply.code(400).send({ error: "Solicitud de alerta inválida" });
      }

      const found = await findAccessibleSpace(
        pParsed.data.spaceId,
        auth.userId,
        auth.didT3n
      );
      if (!found) {
        return reply.code(404).send({ error: "Espacio no encontrado" });
      }

      const rule = await prisma.spaceAlertRule.findFirst({
        where: { id: pParsed.data.alertId, spaceId: found.space.id }
      });
      if (!rule || !rule.enabled) {
        return reply
          .code(404)
          .send({ error: "Alerta no disponible o desactivada" });
      }

      const { mode, note, evidenceRecordId } = bParsed.data;
      const user = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { aliasPublic: true }
      });

      let linkedEvidence: {
        id: string;
        ciphertextHashSha256: string;
        merkleRoot: string | null;
      } | null = null;
      if (evidenceRecordId) {
        linkedEvidence = await prisma.evidenceRecord.findFirst({
          where: { id: evidenceRecordId, userId: auth.userId },
          select: { id: true, ciphertextHashSha256: true, merkleRoot: true }
        });
      }

      const t3 = getT3Gateway();
      const invocation = await t3.invokeAgentCommand({
        userDidT3n: auth.didT3n,
        action: `space_alert_${rule.key}`,
        mode,
        isDuress: false,
        triggerSource: `SPACE_ALERT_${found.space.type}`
      });

      let postId: string | null = null;
      let notifiedCount = 0;
      let whatsappDispatch: TriggerSpaceAlertResponse["whatsappDispatch"] = null;

      await prisma.$transaction(async (tx) => {
        await tx.t3TelemetryLog.create({
          data: {
            userId: auth.userId,
            operation: "INVOKE",
            mode,
            creditsConsumed: invocation.creditsConsumed,
            t3ReferenceId: invocation.t3InvokeId
          }
        });

        if (mode === "REAL") {
          const isCheckin =
            rule.severity === "INFO" && rule.key === "arrived_safe";
          const isConfidentialEnterprise =
            found.space.type === "ENTERPRISE" &&
            rule.audience === "ADMINS_ONLY";

          const post = await tx.spacePost.create({
            data: {
              spaceId: found.space.id,
              authorUserId: auth.userId,
              authorAlias: user?.aliasPublic ?? "Miembro",
              authorDidT3n: auth.didT3n,
              type: isCheckin
                ? "CHECKIN"
                : isConfidentialEnterprise
                  ? "WHISTLEBLOW"
                  : "COMMUNITY_ALERT",
              title: rule.title,
              body:
                note?.trim() ||
                rule.description ||
                `Alerta activada desde ${found.space.name}.`,
              isAnonymous: false,
              isConfidential: isConfidentialEnterprise,
              caseStatus: isConfidentialEnterprise ? "RECEIVED" : null,
              evidenceRecordId: linkedEvidence?.id ?? null,
              evidenceSha256: linkedEvidence?.ciphertextHashSha256 ?? null,
              evidenceMerkleRoot: linkedEvidence?.merkleRoot ?? null,
              t3ReceiptId: invocation.t3InvokeId,
              merkleRoot: invocation.merkleRoot
            }
          });
          postId = post.id;

          if (found.space.type === "PROTECTION") {
            await tx.emergencyEvent.create({
              data: {
                userId: auth.userId,
                mode: "REAL",
                isDuress: false,
                triggerSource: `SPACE_ALERT:${rule.key}`,
                status: "DISPATCHED",
                t3InvokeId: invocation.t3InvokeId,
                merkleRoot: invocation.merkleRoot
              }
            });
          }
        }
      });

      if (mode === "REAL") {
        const recipients = found.space.members
          .filter((m) => {
            if (m.status !== "VERIFIED" || !m.userId || m.userId === auth.userId) {
              return false;
            }
            if (rule.audience === "ADMINS_ONLY") {
              return m.role === "OWNER" || m.role === "ADMIN";
            }
            return true;
          })
          .map((m) => m.userId as string);

        notifiedCount = recipients.length;

        if (recipients.length > 0) {
          void sendPushToUsers(recipients, {
            title:
              rule.severity === "CRITICAL"
                ? `Cifrate · Aviso prioritario (${found.space.name})`
                : `Cifrate · ${found.space.name}`,
            body: rule.title,
            url: `/vault/spaces?id=${encodeURIComponent(found.space.id)}`,
            tag: `cifrate-alert-${found.space.id}-${rule.id}`
          });
        }

        if (
          found.space.type === "PROTECTION" &&
          rule.channel === "WHATSAPP_AND_PUSH"
        ) {
          try {
            whatsappDispatch = await dispatchEmergencyWhatsAppAlerts({
              userId: auth.userId,
              ownerAlias: user?.aliasPublic ?? "Usuaria",
              userDidT3n: auth.didT3n,
              triggerSource: `SPACE_ALERT:${rule.key}`,
              isDuress: false,
              t3InvokeId: invocation.t3InvokeId,
              merkleRoot: invocation.merkleRoot,
              logger: request.log
            });
            notifiedCount = Math.max(
              notifiedCount,
              whatsappDispatch.deliveredCount
            );
          } catch (waErr) {
            request.log.error(
              { err: waErr, spaceId: found.space.id },
              "Fallo despacho WhatsApp en alerta de espacio"
            );
          }
        }
      }

      const res: TriggerSpaceAlertResponse = {
        alertId: rule.id,
        spaceId: found.space.id,
        spaceName: found.space.name,
        mode,
        t3InvokeId: invocation.t3InvokeId,
        merkleRoot: invocation.merkleRoot,
        notifiedCount,
        whatsappDispatch,
        postId,
        createdAt: new Date().toISOString()
      };

      return reply.code(200).send(res);
    }
  );
}
