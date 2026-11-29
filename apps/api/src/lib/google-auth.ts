import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";
import { sha256Hex } from "./crypto.js";

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

export interface VerifiedGoogleIdentity {
  googleSubHash: string;
  emailHash: string;
  emailMasked: string;
  suggestedAlias: string;
}

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) {
    return `${local[0] ?? "*"}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export async function verifyGoogleIdToken(
  idToken: string
): Promise<VerifiedGoogleIdentity> {
  const clientId = env.GOOGLE_CLIENT_ID.trim().replace(/^["']|["']$/g, "");
  if (!clientId) {
    throw new Error(
      "Login con Google aún no configurado en el servidor (falta GOOGLE_CLIENT_ID)"
    );
  }

  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId
  });

  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const emailVerified = payload.email_verified === true;
  const givenName =
    typeof payload.given_name === "string" ? payload.given_name.trim() : "";
  const fullName = typeof payload.name === "string" ? payload.name.trim() : "";

  if (!sub || !email || !emailVerified) {
    throw new Error(
      "Token de Google inválido o sin correo electrónico verificado"
    );
  }

  const rawAlias = givenName || fullName.split(" ")[0] || "Usuaria";
  const suggestedAlias = rawAlias.slice(0, 40);

  return {
    googleSubHash: sha256Hex(`google_sub:${sub}`),
    emailHash: sha256Hex(`google_email:${email}`),
    emailMasked: maskEmail(email),
    suggestedAlias
  };
}
