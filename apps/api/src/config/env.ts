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
    CONTACT_ENCRYPTION_KEY: z.string().optional().default(""),
    WHATSAPP_MODE: z.enum(["auto", "cloud", "fallback"]).default("auto"),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
    WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
    WHATSAPP_API_VERSION: z.string().default("v21.0"),
    WHATSAPP_TEMPLATE_NAME: z.string().optional().default(""),
    WHATSAPP_TEMPLATE_LANG: z.string().optional().default("es"),
    EVIDENCE_STORAGE_DIR: z.string().default("./.evidence_blobs"),
    VAPID_PUBLIC_KEY: z.string().optional().default(""),
    VAPID_PRIVATE_KEY: z.string().optional().default(""),
    VAPID_SUBJECT: z.string().optional().default("mailto:seguridad@cifrate.app")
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
