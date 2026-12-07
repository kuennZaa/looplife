import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
export type Pool = pg.Pool;
export type PoolClient = pg.PoolClient;

const connectionString = process.env.DATABASE_URL;
let _pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!_pool) {
    if (!connectionString) throw new Error("DATABASE_URL is required");
    _pool = new Pool({
      connectionString,
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
    });
  }
  return _pool;
}

export function setPool(p: pg.Pool) {
  _pool = p;
}

export const pool: pg.Pool = new Proxy({} as pg.Pool, {
  get(_target, prop) {
    const p = getPool() as any;
    const val = p[prop];
    return typeof val === "function" ? val.bind(p) : val;
  },
}) as unknown as pg.Pool;

export async function query<T = unknown>(text: string, params: unknown[] = []) {
  const res = await getPool().query(text, params);
  return res as unknown as { rows: T[]; rowCount: number | null };
}

export async function withTx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
