import type { FastifyInstance } from "fastify";
import type { HealthResponse } from "@cifrate/shared";
import { checkDatabaseConnection } from "../lib/prisma.js";
import { getT3Gateway } from "../t3/index.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async (_request, reply) => {
    const dbOk = await checkDatabaseConnection();
    const t3Status = getT3Gateway().getStatus();

    const body: HealthResponse = {
      status: dbOk && t3Status.ready ? "ok" : "degraded",
      service: "@cifrate/api",
      timestamp: new Date().toISOString(),
      db: dbOk ? "connected" : "disconnected",
      t3Runtime: t3Status
    };

    return reply.code(200).send(body);
  });
}
