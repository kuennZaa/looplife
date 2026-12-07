import { Router } from "express";
import { z } from "zod";
import { pool } from "../lib/db.js";
import { AuthRequest, requireAuth } from "../middleware/auth.js";

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth);

const nameSchema = z.string().trim().min(1).max(40);
const colorSchema = z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/);

categoriesRouter.get("/", async (req: AuthRequest, res) => {
  const r = await pool.query(
    "SELECT id, name, color, is_default, is_system, sort_order FROM categories WHERE user_id=$1 ORDER BY sort_order ASC, name ASC",
    [req.userId]
  );
  return res.json({ categories: r.rows });
});

categoriesRouter.post("/", async (req: AuthRequest, res) => {
  const parsed = z.object({ name: nameSchema, color: colorSchema.optional().default("#808080") }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  try {
    const r = await pool.query(
      "INSERT INTO categories (user_id, name, color, is_default, is_system, sort_order) VALUES ($1,$2,$3,false,false,100) RETURNING id, name, color, is_default, is_system, sort_order",
      [req.userId, parsed.data.name, parsed.data.color]
    );
    return res.status(201).json({ category: r.rows[0] });
  } catch (e: any) {
    if (e?.code === "23505") return res.status(409).json({ error: "category_exists" });
    throw e;
  }
});

categoriesRouter.put("/:id", async (req: AuthRequest, res) => {
  const parsed = z.object({ name: nameSchema.optional(), color: colorSchema.optional() }).safeParse(req.body);
  if (!parsed.success || (!parsed.data.name && !parsed.data.color)) return res.status(400).json({ error: "invalid_input" });
  const { id } = req.params;
  const existing = await pool.query("SELECT id, is_system FROM categories WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });
  const name = parsed.data.name ?? null;
  const color = parsed.data.color ?? null;
  try {
    const r = await pool.query(
      `UPDATE categories SET name=COALESCE($1,name), color=COALESCE($2,color) WHERE id=$3 AND user_id=$4
       RETURNING id, name, color, is_default, is_system, sort_order`,
      [name, color, id, req.userId]
    );
    return res.json({ category: r.rows[0] });
  } catch (e: any) {
    if (e?.code === "23505") return res.status(409).json({ error: "category_exists" });
    throw e;
  }
});

categoriesRouter.delete("/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const existing = await pool.query("SELECT id, is_system, name FROM categories WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });
  const cat = existing.rows[0] as { id: string; is_system: boolean; name: string };
  if (cat.is_system) return res.status(400).json({ error: "cannot_delete_system_category" });

  // Reassign transactions to system "Other" category
  const other = await pool.query("SELECT id FROM categories WHERE user_id=$1 AND is_system=true LIMIT 1", [req.userId]);
  let otherId = other.rows[0]?.id as string | undefined;
  if (!otherId) {
    // fallback: create Other
    const created = await pool.query(
      "INSERT INTO categories (user_id, name, color, is_default, is_system, sort_order) VALUES ($1,'Other','#808080',true,true,999) ON CONFLICT (user_id,name) DO UPDATE SET is_system=true RETURNING id",
      [req.userId]
    );
    otherId = created.rows[0].id as string;
  }
  if (otherId === id) return res.status(400).json({ error: "cannot_delete_system_category" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE transactions SET category_id=$1 WHERE category_id=$2 AND user_id=$3", [otherId, id, req.userId]);
    await client.query("DELETE FROM categories WHERE id=$1 AND user_id=$2", [id, req.userId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  return res.json({ ok: true, reassignedTo: otherId });
});
