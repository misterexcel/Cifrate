import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { circleRoutes } from "./routes/circle.js";
import { healthRoutes } from "./routes/health.js";
import { getT3Gateway } from "./t3/index.js";

async function bootstrap(): Promise<void> {
  const app = Fastify({
    logger: true
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(",").map((item) => item.trim()),
    credentials: true
  });

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(circleRoutes);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Cerrando servidor @cifrate/api");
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
