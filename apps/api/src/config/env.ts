import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatorio"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET debe tener al menos 32 caracteres"),
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    T3_MODE: z.enum(["live", "mock"]).default("mock"),
    T3_ENV: z.enum(["sandbox", "testnet", "production"]).default("testnet"),
    T3N_API_KEY: z.string().optional().default(""),
    T3N_TENANT_PRIVATE_KEY: z.string().optional().default(""),
    T3N_AGENT_API_KEY: z.string().optional().default(""),
    T3N_CONTRACT_ID: z.string().optional().default(""),
    GOOGLE_CLIENT_ID: z.string().optional().default(""),
    EVIDENCE_STORAGE_DIR: z.string().default("./.evidence_blobs")
  })
  .superRefine((data, ctx) => {
    if (data.T3_MODE === "live" && !data.T3N_API_KEY.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["T3N_API_KEY"],
        message: "T3N_API_KEY es obligatorio cuando T3_MODE=live"
      });
    }
  });

export const env = envSchema.parse(process.env);
