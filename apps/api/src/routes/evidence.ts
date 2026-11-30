import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type {
  EvidenceBlobResponse,
  EvidenceRecordDto,
  VerifyEvidenceResponse
} from "@cifrate/shared";
import { env } from "../config/env.js";
import { requireAuth } from "../lib/auth-guard.js";
import { sha256Hex } from "../lib/crypto.js";
import { prisma } from "../lib/prisma.js";
import { getT3Gateway } from "../t3/index.js";

const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;

const sealSchema = z.object({
  evidenceType: z.enum(["AUDIO", "IMAGE", "DOCUMENT"]),
  mode: z.enum(["REAL", "SIMULATION"]).default("REAL"),
  ciphertextBase64: z.string().min(16),
  ivBase64: z.string().min(12),
  ciphertextHashSha256: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "Hash SHA-256 inválido")
});

function toEvidenceDto(row: {
  id: string;
  evidenceType: "AUDIO" | "IMAGE" | "DOCUMENT";
  mode: "REAL" | "SIMULATION";
  ciphertextHashSha256: string;
  cipherAlgorithm: string;
  t3MapKey: string;
  merkleRoot: string | null;
  t3Timestamp: Date | null;
  ivBase64?: string | null;
  byteLength?: number | null;
  createdAt: Date;
}): EvidenceRecordDto {
  return {
    id: row.id,
    evidenceType: row.evidenceType,
    mode: row.mode,
    ciphertextHashSha256: row.ciphertextHashSha256,
    cipherAlgorithm: row.cipherAlgorithm,
    t3MapKey: row.t3MapKey,
    merkleRoot: row.merkleRoot,
    t3Timestamp: row.t3Timestamp ? row.t3Timestamp.toISOString() : null,
    hasStoredBlob: Boolean(row.byteLength && row.byteLength > 0),
    ivBase64: row.ivBase64 ?? null,
    byteLength: row.byteLength ?? null,
    createdAt: row.createdAt.toISOString()
  };
}

export async function evidenceRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/evidence/verify", async (request, reply) => {
    const querySchema = z.object({
      hash: z
        .string()
        .trim()
        .regex(/^[0-9a-fA-F]{64}$/, "Hash SHA-256 inválido")
        .optional(),
      merkle: z
        .string()
        .trim()
        .min(8, "Merkle Root inválido")
        .max(128)
        .optional()
    });

    const parsed = querySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        error:
          parsed.error.issues[0]?.message ?? "Parámetros de verificación inválidos"
      });
    }

    const hashNormalized = parsed.data.hash?.toLowerCase();
    const merkleNormalized = parsed.data.merkle;
    if (!hashNormalized && !merkleNormalized) {
      return reply.code(400).send({
        error: "Debes proporcionar al menos un hash SHA-256 o un Merkle Root"
      });
    }

    const whereClause =
      hashNormalized && merkleNormalized
        ? {
            ciphertextHashSha256: hashNormalized,
            merkleRoot: merkleNormalized
          }
        : hashNormalized
          ? { ciphertextHashSha256: hashNormalized }
          : { merkleRoot: merkleNormalized };

    const record = await prisma.evidenceRecord.findFirst({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { didT3n: true } }
      }
    });

    if (!record) {
      const notFound: VerifyEvidenceResponse = { verified: false };
      return reply.code(200).send(notFound);
    }

    const did = record.user.didT3n;
    const ownerDidPrefix =
      did.length > 22 ? `${did.slice(0, 14)}...${did.slice(-6)}` : did;

    const verifiedResponse: VerifyEvidenceResponse = {
      verified: true,
      evidenceId: record.id,
      evidenceType: record.evidenceType,
      mode: record.mode,
      cipherAlgorithm: record.cipherAlgorithm,
      ciphertextHashSha256: record.ciphertextHashSha256,
      merkleRoot: record.merkleRoot,
      t3MapKey: record.t3MapKey,
      t3Timestamp: record.t3Timestamp ? record.t3Timestamp.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      ownerDidPrefix
    };

    return reply.code(200).send(verifiedResponse);
  });

  app.get("/api/evidence", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const rows = await prisma.evidenceRecord.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        evidenceType: true,
        mode: true,
        ciphertextHashSha256: true,
        cipherAlgorithm: true,
        t3MapKey: true,
        merkleRoot: true,
        t3Timestamp: true,
        ivBase64: true,
        byteLength: true,
        createdAt: true
      }
    });

    return reply.code(200).send({
      evidences: rows.map(toEvidenceDto)
    });
  });

  app.get("/api/evidence/:id/blob", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const paramsSchema = z.object({ id: z.string().min(4) });
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID de evidencia inválido" });
    }

    const record = await prisma.evidenceRecord.findFirst({
      where: { id: parsed.data.id, userId: auth.userId }
    });
    if (!record) {
      return reply.code(404).send({ error: "Evidencia no encontrada" });
    }

    let cipherBuf: Buffer | null = record.encryptedBlob
      ? Buffer.from(record.encryptedBlob)
      : null;

    if (!cipherBuf) {
      try {
        const diskPath = path.join(
          path.resolve(env.EVIDENCE_STORAGE_DIR),
          record.storageObjectKey
        );
        cipherBuf = await readFile(diskPath);
      } catch {
        cipherBuf = null;
      }
    }

    if (!cipherBuf || cipherBuf.length === 0) {
      return reply.code(404).send({
        error:
          "El paquete cifrado .enc no se encuentra almacenado para este registro antiguo"
      });
    }

    const response: EvidenceBlobResponse = {
      id: record.id,
      evidenceType: record.evidenceType,
      ciphertextBase64: cipherBuf.toString("base64"),
      ivBase64: record.ivBase64,
      ciphertextHashSha256: record.ciphertextHashSha256,
      cipherAlgorithm: record.cipherAlgorithm,
      byteLength: cipherBuf.length
    };

    return reply.code(200).send(response);
  });

  app.post("/api/evidence/seal", async (request, reply) => {
    const auth = await requireAuth(request, reply);
    if (!auth) return;

    const parsed = sealSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Payload de evidencia inválido"
      });
    }

    const { evidenceType, mode, ciphertextBase64, ivBase64, ciphertextHashSha256 } =
      parsed.data;
    const cipherBuffer = Buffer.from(ciphertextBase64, "base64");
    if (cipherBuffer.length === 0) {
      return reply.code(400).send({ error: "Ciphertext vacío" });
    }
    if (cipherBuffer.length > MAX_EVIDENCE_BYTES) {
      return reply.code(413).send({
        error: "La evidencia cifrada supera el límite máximo de 8 MB"
      });
    }

    // Verificar integridad de origen antes de sellar en el enclave
    const computedSha256 = sha256Hex(cipherBuffer);
    if (computedSha256.toLowerCase() !== ciphertextHashSha256.toLowerCase()) {
      return reply.code(400).send({
        error: "Integridad fallida: el hash SHA-256 no coincide con el blob cifrado"
      });
    }

    const objectKey = `${randomUUID()}.enc`;
    try {
      const storageDir = path.resolve(env.EVIDENCE_STORAGE_DIR);
      await mkdir(storageDir, { recursive: true });
      await writeFile(path.join(storageDir, objectKey), cipherBuffer);
    } catch (diskErr) {
      request.log.warn(
        { err: diskErr },
        "No se pudo escribir copia en disco local; se persiste blob E2EE en PostgreSQL"
      );
    }

    const t3 = getT3Gateway();
    const sealed = await t3.sealEvidenceHash({
      userDidT3n: auth.didT3n,
      ciphertextHashSha256: computedSha256,
      mode
    });

    const record = await prisma.$transaction(async (tx) => {
      const created = await tx.evidenceRecord.create({
        data: {
          userId: auth.userId,
          evidenceType,
          mode,
          ciphertextHashSha256: computedSha256,
          cipherAlgorithm: "AES-256-GCM",
          storageObjectKey: objectKey,
          encryptedBlob: new Uint8Array(cipherBuffer),
          ivBase64,
          byteLength: cipherBuffer.length,
          t3MapKey: sealed.t3MapKey,
          merkleRoot: sealed.merkleRoot,
          t3Timestamp: new Date(sealed.t3Timestamp)
        }
      });

      await tx.t3TelemetryLog.create({
        data: {
          userId: auth.userId,
          operation: "SEAL",
          mode,
          creditsConsumed: sealed.creditsConsumed,
          t3ReferenceId: sealed.merkleRoot
        }
      });

      return created;
    });

    return reply.code(201).send(toEvidenceDto(record));
  });
}
