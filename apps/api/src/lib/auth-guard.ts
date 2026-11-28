import type { FastifyReply, FastifyRequest } from "fastify";
import { verifySessionToken } from "./crypto.js";

export interface AuthenticatedUser {
  userId: string;
  didT3n: string;
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<AuthenticatedUser | null> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    await reply.code(401).send({ error: "Autenticación requerida" });
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    await reply.code(401).send({ error: "Token vacío" });
    return null;
  }

  try {
    const payload = await verifySessionToken(token);
    if (payload.isDuress) {
      await reply.code(401).send({ error: "Sesión no válida" });
      return null;
    }
    return {
      userId: payload.sub,
      didT3n: payload.didT3n
    };
  } catch {
    await reply.code(401).send({ error: "Sesión expirada o inválida" });
    return null;
  }
}
