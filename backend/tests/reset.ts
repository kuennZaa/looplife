import { getPool } from "../src/lib/db.js";

export async function resetDb() {
  const pool = getPool();
  await pool.query("DELETE FROM workout_checks");
  await pool.query("DELETE FROM program_days");
  await pool.query("DELETE FROM programs");
  await pool.query("DELETE FROM transactions");
  await pool.query("DELETE FROM categories");
  await pool.query("DELETE FROM refresh_tokens");
  await pool.query("DELETE FROM users");
}
