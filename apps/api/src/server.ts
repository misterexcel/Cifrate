import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { startJourneyWatchdog } from "./jobs/journey-watchdog.js";
import { prisma } from "./lib/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { circleRoutes } from "./routes/circle.js";
import { emergencyRoutes } from "./routes/emergency.js";
import { evidenceRoutes } from "./routes/evidence.js";
import { guardianRoutes } from "./routes/guardian.js";
import { healthRoutes } from "./routes/health.js";
import { journeyRoutes } from "./routes/journeys.js";
import { metricsRoutes } from "./routes/metrics.js";
import { pushRoutes } from "./routes/push.js";
import { spaceRoutes } from "./routes/spaces.js";
import { getT3Gateway } from "./t3/index.js";

async function bootstrap(): Promise<void> {
  const app = Fastify({
    logger: true,
    bodyLimit: 15 * 1024 * 1024
  });

  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((item) =>
      item.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "")
    )
    .filter(Boolean);

  await app.register(cors, {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  });

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(circleRoutes);
  await app.register(emergencyRoutes);
  await app.register(journeyRoutes);
  await app.register(evidenceRoutes);
  await app.register(guardianRoutes);
  await app.register(metricsRoutes);
  await app.register(pushRoutes);
  await app.register(spaceRoutes);

  const stopWatchdog = startJourneyWatchdog(app.log);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Cerrando servidor @cifrate/api");
    stopWatchdog();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: env.PORT, host: "0.0.0.0" });

  const t3Gateway = getT3Gateway();
  void t3Gateway.init().then(() => {
    app.log.info({ t3Runtime: t3Gateway.getStatus() }, "T3Gateway inicializado");
  });
}

bootstrap().catch(async (error) => {
  console.error("Error fatal iniciando @cifrate/api:", error);
  await prisma.$disconnect();
  process.exit(1);
});
