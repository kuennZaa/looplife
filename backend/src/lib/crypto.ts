import argon2 from "argon2";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { config } from "./config.js";

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId, typ: "access" }, config.jwtAccessSecret, { expiresIn: `${config.accessTtlMinutes}m` });
}

export function verifyAccessToken(token: string): { userId: string } {
  const payload = jwt.verify(token, config.jwtAccessSecret) as { sub: string; typ: string };
  if (payload.typ !== "access" || !payload.sub) throw new Error("Invalid token");
  return { userId: payload.sub };
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateRecoveryKey(): string {
  // 16 bytes => 32 hex chars, grouped for readability
  const raw = crypto.randomBytes(16).toString("hex").toUpperCase();
  return raw.match(/.{1,4}/g)!.join("-");
}

export function normalizeRecoveryKey(input: string): string {
  return input.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
}

export async function hashRecoveryKey(key: string): Promise<string> {
  // hash the normalized form
  return argon2.hash(normalizeRecoveryKey(key), { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyRecoveryKey(hash: string, key: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, normalizeRecoveryKey(key));
  } catch {
    return false;
  }
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}
