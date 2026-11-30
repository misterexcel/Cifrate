import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions
} from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../config/env.js";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(pin, salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!salt || !expectedHex || !Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false;
  }
  const derived = await scryptAsync(pin, salt, KEY_LEN, { N: n, r, p });
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

function getContactCipherKey(): Buffer {
  const secretSeed = env.CONTACT_ENCRYPTION_KEY.trim() || env.JWT_SECRET;
  return createHash("sha256")
    .update(`cifrate:contact-phone-v1:${secretSeed}`)
    .digest();
}

export function normalizeWhatsAppPhone(input: string): string {
  const cleaned = input.replace(/[^\d+]/g, "");
  let digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;

  if (digits.length === 9 && digits.startsWith("9")) {
    digits = `56${digits}`;
  } else if (digits.length === 10 && digits.startsWith("09")) {
    digits = `56${digits.slice(1)}`;
  }

  if (!/^\d{8,15}$/.test(digits)) {
    throw new Error(
      "Número WhatsApp inválido. Usa formato internacional (ej. +56 9 1234 5678)."
    );
  }

  return digits;
}

export function maskWhatsAppPhone(digits: string): string {
  if (digits.startsWith("569") && digits.length === 11) {
    return `+56 9 •••• ${digits.slice(-4)}`;
  }
  return `+${digits.slice(0, 2)} •••• ${digits.slice(-4)}`;
}

export function encryptContactSecret(plaintext: string): string {
  const key = getContactCipherKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();
  return `v1$${iv.toString("base64")}$${tag.toString("base64")}$${encrypted.toString("base64")}`;
}

export function decryptContactSecret(encoded: string): string {
  const parts = encoded.split("$");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Formato de secreto cifrado inválido");
  }
  const iv = Buffer.from(parts[1]!, "base64");
  const tag = Buffer.from(parts[2]!, "base64");
  const ciphertext = Buffer.from(parts[3]!, "base64");
  const decipher = createDecipheriv("aes-256-gcm", getContactCipherKey(), iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);
  return decrypted.toString("utf8");
}

export interface SessionPayload {
  sub: string;
  didT3n: string;
  isDuress?: boolean;
}

const jwtKey = new TextEncoder().encode(env.JWT_SECRET);

export async function signSessionToken(
  payload: SessionPayload,
  expiresIn = "2h"
): Promise<string> {
  return new SignJWT({ didT3n: payload.didT3n, isDuress: Boolean(payload.isDuress) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(jwtKey);
}

export async function verifySessionToken(token: string): Promise<SessionPayload> {
  const { payload } = await jwtVerify(token, jwtKey);
  if (!payload.sub || typeof payload.didT3n !== "string") {
    throw new Error("Token de sesión inválido");
  }
  return {
    sub: payload.sub,
    didT3n: payload.didT3n,
    isDuress: Boolean(payload.isDuress)
  };
}
