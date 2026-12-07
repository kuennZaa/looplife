import "dotenv/config";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret-1234567890abcd";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret-1234567890abcd";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://localhost:5432/looplife_test";
process.env.NODE_ENV = "test";

import { newDb } from "pg-mem";
import { v4 as uuidv4 } from "uuid";
import { setPool } from "../src/lib/db.js";

export async function createTestDb() {
  const db = newDb({ autoCreateForeignKeyIndices: true });
  db.public.registerFunction({ name: "gen_random_uuid", returns: "uuid" as any, implementation: () => uuidv4(), impure: true });
  db.public.registerFunction({ name: "now", returns: "timestamptz" as any, implementation: () => new Date().toISOString(), impure: true });

  const adapter = db.adapters.createPg();
  const pool = new adapter.Pool();
  setPool(pool as any);

  // pg-mem compatible schema
  await pool.query(`
    CREATE TABLE users (
      id UUID DEFAULT gen_random_uuid(),
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      recovery_key_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (id)
    );
  `);
  await pool.query(`
    CREATE TABLE refresh_tokens (
      id UUID DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      revoked_at TIMESTAMPTZ,
      PRIMARY KEY (id)
    );
  `);
  await pool.query(`
    CREATE TABLE categories (
      id UUID DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#808080',
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (id),
      UNIQUE(user_id, name)
    );
  `);
  await pool.query(`
    CREATE TABLE transactions (
      id UUID DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('in','out')),
      amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
      category_id UUID NOT NULL REFERENCES categories(id),
      date DATE NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (id)
    );
  `);
  await pool.query(`
    CREATE TABLE programs (
      id UUID DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (id)
    );
  `);
  await pool.query(`
    CREATE TABLE program_days (
      id UUID DEFAULT gen_random_uuid(),
      program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
      label TEXT NOT NULL DEFAULT 'Rest',
      is_rest BOOLEAN NOT NULL DEFAULT TRUE,
      PRIMARY KEY (id),
      UNIQUE(program_id, weekday)
    );
  `);
  await pool.query(`
    CREATE TABLE workout_checks (
      id UUID DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      checked BOOLEAN NOT NULL DEFAULT FALSE,
      marked_rest BOOLEAN NOT NULL DEFAULT FALSE,
      program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now(),
      PRIMARY KEY (id),
      UNIQUE(user_id, date)
    );
  `);
  await pool.query(`CREATE TABLE schema_migrations (id TEXT, applied_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(id))`);
  await pool.query(`INSERT INTO schema_migrations (id) VALUES ('001_init')`);

  return { db, pool, close: async () => { await (pool as any).end?.(); } };
}
