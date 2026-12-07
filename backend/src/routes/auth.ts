import { Router } from "express";
import { z } from "zod";
import { pool, withTx } from "../lib/db.js";
import {
  hashPassword, verifyPassword, signAccessToken, generateRefreshToken, hashToken,
  generateRecoveryKey, hashRecoveryKey, verifyRecoveryKey
} from "../lib/crypto.js";
import { config } from "../lib/config.js";
import { DEFAULT_CATEGORIES } from "../lib/money.js";
import { AuthRequest, requireAuth } from "../middleware/auth.js";
import { authLimiter, strictAuthLimiter } from "../middleware/rateLimit.js";

export const authRouter = Router();

const usernameSchema = z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_.-]+$/, "invalid_username");
const passwordSchema = z.string().min(8).max(128);

function normalizeUsername(u: string) {
  return u.trim().toLowerCase();
}

async function issueTokens(userId: string, stayLoggedIn: boolean) {
  const accessToken = signAccessToken(userId);
  const refreshToken = generateRefreshToken();
  const tokenHash = hashToken(refreshToken);
  const days = stayLoggedIn ? config.refreshTtlDays : config.refreshTtlDaysShort;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await pool.query(
    "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)",
    [userId, tokenHash, expiresAt]
  );
  return { accessToken, refreshToken, expiresAt: expiresAt.toISOString() };
}

async function seedDefaultCategories(userId: string) {
  const values: string[] = [];
  const params: unknown[] = [];
  DEFAULT_CATEGORIES.forEach((c, i) => {
    params.push(userId, c.name, c.color, true, c.name === "Other", i);
    const base = i * 6;
    values.push(`($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6})`);
  });
  await pool.query(
    `INSERT INTO categories (user_id, name, color, is_default, is_system, sort_order) VALUES ${values.join(",")} ON CONFLICT (user_id, name) DO NOTHING`,
    params
  );
}

authRouter.post("/register", authLimiter, async (req, res) => {
  const parsed = z.object({ username: usernameSchema, password: passwordSchema }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const username = normalizeUsername(parsed.data.username);
  const password = parsed.data.password;

  const existing = await pool.query("SELECT id FROM users WHERE username=$1", [username]);
  // Generic-ish but registration must signal taken name; we keep message non-specific about other data.
  if (existing.rows.length > 0) return res.status(409).json({ error: "username_unavailable" });

  const passwordHash = await hashPassword(password);
  const recoveryKey = generateRecoveryKey();
  const recoveryKeyHash = await hashRecoveryKey(recoveryKey);

  const user = await withTx(async (client) => {
    const r = await client.query(
      "INSERT INTO users (username, password_hash, recovery_key_hash) VALUES ($1,$2,$3) RETURNING id, username, created_at",
      [username, passwordHash, recoveryKeyHash]
    );
    return r.rows[0] as { id: string; username: string; created_at: string };
  });
  await seedDefaultCategories(user.id);
  const tokens = await issueTokens(user.id, true);

  return res.status(201).json({
    user: { id: user.id, username: user.username },
    recoveryKey, // shown once
    ...tokens,
  });
});

authRouter.post("/login", strictAuthLimiter, async (req, res) => {
  const parsed = z.object({
    username: z.string().trim().min(1).max(64),
    password: z.string().min(1).max(128),
    stayLoggedIn: z.boolean().optional().default(true),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const username = normalizeUsername(parsed.data.username);
  const { password, stayLoggedIn } = parsed.data;
  const r = await pool.query("SELECT id, username, password_hash FROM users WHERE username=$1", [username]);
  const invalid = () => res.status(401).json({ error: "invalid_credentials" });
  if (r.rows.length === 0) {
    // spend time to reduce timing leak
    await hashPassword("dummy-password");
    return invalid();
  }
  const user = r.rows[0] as { id: string; username: string; password_hash: string };
  const ok = await verifyPassword(user.password_hash, password);
  if (!ok) return invalid();

  const tokens = await issueTokens(user.id, stayLoggedIn);
  return res.json({ user: { id: user.id, username: user.username }, ...tokens });
});

authRouter.post("/refresh", authLimiter, async (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(20).max(500) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const tokenHash = hashToken(parsed.data.refreshToken);

  const result = await withTx(async (client) => {
    const r = await client.query(
      `SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash=$1 FOR UPDATE`,
      [tokenHash]
    );
    if (r.rows.length === 0) return null;
    const row = r.rows[0] as { id: string; user_id: string; expires_at: string; revoked_at: string | null };
    if (row.revoked_at) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) return null;
    // rotate
    await client.query("UPDATE refresh_tokens SET revoked_at=now() WHERE id=$1", [row.id]);
    return { userId: row.user_id };
  });

  if (!result) return res.status(401).json({ error: "invalid_refresh" });

  // preserve remaining lifetime roughly by issuing a new 30-day token (simple/safe)
  const accessToken = signAccessToken(result.userId);
  const refreshToken = generateRefreshToken();
  const newHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + config.refreshTtlDays * 24 * 60 * 60 * 1000);
  await pool.query(
    "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)",
    [result.userId, newHash, expiresAt]
  );
  return res.json({ accessToken, refreshToken, expiresAt: expiresAt.toISOString() });
});

authRouter.post("/logout", requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ refreshToken: z.string().min(20).max(500).optional() }).safeParse(req.body);
  if (parsed.success && parsed.data.refreshToken) {
    const tokenHash = hashToken(parsed.data.refreshToken);
    await pool.query("UPDATE refresh_tokens SET revoked_at=now() WHERE token_hash=$1 AND user_id=$2 AND revoked_at IS NULL", [tokenHash, req.userId]);
  } else {
    // revoke all for this user (safe default)
    await pool.query("UPDATE refresh_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL", [req.userId]);
  }
  return res.json({ ok: true });
});

authRouter.post("/recover/reset", strictAuthLimiter, async (req, res) => {
  const parsed = z.object({
    username: z.string().trim().min(1).max(64),
    recoveryKey: z.string().min(8).max(128),
    newPassword: passwordSchema,
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const username = normalizeUsername(parsed.data.username);
  const generic = () => res.status(400).json({ error: "recovery_failed" });

  const r = await pool.query("SELECT id, recovery_key_hash FROM users WHERE username=$1", [username]);
  if (r.rows.length === 0) {
    await hashPassword("dummy");
    return generic();
  }
  const user = r.rows[0] as { id: string; recovery_key_hash: string };
  const ok = await verifyRecoveryKey(user.recovery_key_hash, parsed.data.recoveryKey);
  if (!ok) return generic();

  const newHash = await hashPassword(parsed.data.newPassword);
  const newRecoveryKey = generateRecoveryKey();
  const newRecoveryHash = await hashRecoveryKey(newRecoveryKey);

  await withTx(async (client) => {
    await client.query("UPDATE users SET password_hash=$1, recovery_key_hash=$2 WHERE id=$3", [newHash, newRecoveryHash, user.id]);
    await client.query("UPDATE refresh_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL", [user.id]);
  });

  return res.json({ ok: true, recoveryKey: newRecoveryKey });
});

authRouter.post("/change-password", requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const r = await pool.query("SELECT password_hash FROM users WHERE id=$1", [req.userId]);
  if (r.rows.length === 0) return res.status(401).json({ error: "unauthorized" });
  const ok = await verifyPassword((r.rows[0] as any).password_hash, parsed.data.currentPassword);
  if (!ok) return res.status(400).json({ error: "invalid_current_password" });
  const newHash = await hashPassword(parsed.data.newPassword);
  await withTx(async (client) => {
    await client.query("UPDATE users SET password_hash=$1 WHERE id=$2", [newHash, req.userId]);
    await client.query("UPDATE refresh_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL", [req.userId]);
  });
  return res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const r = await pool.query("SELECT id, username, created_at FROM users WHERE id=$1", [req.userId]);
  if (r.rows.length === 0) return res.status(401).json({ error: "unauthorized" });
  return res.json({ user: r.rows[0] });
});

authRouter.delete("/account", requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const r = await pool.query("SELECT password_hash FROM users WHERE id=$1", [req.userId]);
  if (r.rows.length === 0) return res.status(401).json({ error: "unauthorized" });
  const ok = await verifyPassword((r.rows[0] as any).password_hash, parsed.data.password);
  if (!ok) return res.status(400).json({ error: "invalid_credentials" });
  await pool.query("DELETE FROM users WHERE id=$1", [req.userId]);
  return res.json({ ok: true });
});
