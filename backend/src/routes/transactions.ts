import { Router } from "express";
import { z } from "zod";
import { pool } from "../lib/db.js";
import { AuthRequest, requireAuth } from "../middleware/auth.js";
import { isValidDateStr, parseMinorAmount, normalizeDate } from "../lib/money.js";

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth);

const txSchema = z.object({
  type: z.enum(["in", "out"]),
  amount: z.union([z.number(), z.string()]),
  amountMinor: z.number().int().nonnegative().optional(),
  categoryId: z.string().uuid(),
  date: z.string().refine(isValidDateStr, "invalid_date"),
  note: z.string().max(500).optional().default(""),
});

function resolveMinor(body: any): number | null {
  if (typeof body.amountMinor === "number" && Number.isInteger(body.amountMinor) && body.amountMinor >= 0) {
    return body.amountMinor;
  }
  return parseMinorAmount(body.amount);
}

function mapTx(row: any) {
  return { ...row, date: normalizeDate(row.date), amount_minor: Number(row.amount_minor) };
}

transactionsRouter.get("/", async (req: AuthRequest, res) => {
  const { from, to, type, categoryId } = req.query as Record<string, string | undefined>;
  const conds = ["t.user_id=$1"];
  const params: unknown[] = [req.userId];
  let i = 2;
  if (from) {
    if (!isValidDateStr(from)) return res.status(400).json({ error: "invalid_from" });
    conds.push(`t.date >= $${i++}`); params.push(from);
  }
  if (to) {
    if (!isValidDateStr(to)) return res.status(400).json({ error: "invalid_to" });
    conds.push(`t.date <= $${i++}`); params.push(to);
  }
  if (type) {
    if (type !== "in" && type !== "out") return res.status(400).json({ error: "invalid_type" });
    conds.push(`t.type = $${i++}`); params.push(type);
  }
  if (categoryId) {
    conds.push(`t.category_id = $${i++}`); params.push(categoryId);
  }
  const r = await pool.query(
    `SELECT t.id, t.type, t.amount_minor, t.category_id, t.date as date, t.note, t.created_at, t.updated_at,
            c.name as category_name, c.color as category_color
     FROM transactions t JOIN categories c ON c.id=t.category_id AND c.user_id=t.user_id
     WHERE ${conds.join(" AND ")}
     ORDER BY t.date DESC, t.created_at DESC
     LIMIT 1000`,
    params
  );
  return res.json({ transactions: r.rows.map(mapTx) });
});

transactionsRouter.post("/", async (req: AuthRequest, res) => {
  const parsed = txSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });
  const amountMinor = resolveMinor(parsed.data);
  if (amountMinor === null) return res.status(400).json({ error: "invalid_amount" });
  if (amountMinor <= 0) return res.status(400).json({ error: "amount_must_be_positive" });

  const cat = await pool.query("SELECT id FROM categories WHERE id=$1 AND user_id=$2", [parsed.data.categoryId, req.userId]);
  if (cat.rows.length === 0) return res.status(400).json({ error: "invalid_category" });

  const r = await pool.query(
    `INSERT INTO transactions (user_id, type, amount_minor, category_id, date, note)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, type, amount_minor, category_id, date as date, note, created_at, updated_at`,
    [req.userId, parsed.data.type, amountMinor, parsed.data.categoryId, parsed.data.date, parsed.data.note || ""]
  );
  return res.status(201).json({ transaction: mapTx(r.rows[0]) });
});

transactionsRouter.put("/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const parsed = txSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const existing = await pool.query("SELECT id FROM transactions WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });

  const updates: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  if (parsed.data.type) { updates.push(`type=$${i++}`); params.push(parsed.data.type); }
  if (parsed.data.amount !== undefined || parsed.data.amountMinor !== undefined) {
    const minor = resolveMinor(parsed.data);
    if (minor === null || minor <= 0) return res.status(400).json({ error: "invalid_amount" });
    updates.push(`amount_minor=$${i++}`); params.push(minor);
  }
  if (parsed.data.categoryId) {
    const cat = await pool.query("SELECT id FROM categories WHERE id=$1 AND user_id=$2", [parsed.data.categoryId, req.userId]);
    if (cat.rows.length === 0) return res.status(400).json({ error: "invalid_category" });
    updates.push(`category_id=$${i++}`); params.push(parsed.data.categoryId);
  }
  if (parsed.data.date) { updates.push(`date=$${i++}`); params.push(parsed.data.date); }
  if (parsed.data.note !== undefined) { updates.push(`note=$${i++}`); params.push(parsed.data.note); }
  if (updates.length === 0) return res.status(400).json({ error: "no_changes" });
  updates.push(`updated_at=now()`);
  params.push(id, req.userId);
  const r = await pool.query(
    `UPDATE transactions SET ${updates.join(", ")} WHERE id=$${i++} AND user_id=$${i++}
     RETURNING id, type, amount_minor, category_id, date as date, note, created_at, updated_at`,
    params
  );
  return res.json({ transaction: mapTx(r.rows[0]) });
});

transactionsRouter.delete("/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const r = await pool.query("DELETE FROM transactions WHERE id=$1 AND user_id=$2 RETURNING id", [id, req.userId]);
  if ((r.rowCount ?? 0) === 0) return res.status(404).json({ error: "not_found" });
  return res.json({ ok: true });
});

transactionsRouter.get("/summary/day", async (req: AuthRequest, res) => {
  const date = (req.query.date as string) || "";
  if (!isValidDateStr(date)) return res.status(400).json({ error: "invalid_date" });
  return res.json(await getSummary(req.userId!, date, date));
});

transactionsRouter.get("/summary/month", async (req: AuthRequest, res) => {
  const month = (req.query.month as string) || "";
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "invalid_month" });
  const from = `${month}-01`;
  const lastDay = new Date(Date.UTC(parseInt(month.slice(0,4),10), parseInt(month.slice(5,7),10), 0)).getUTCDate();
  const to = `${month}-${String(lastDay).padStart(2,"0")}`;
  return res.json(await getSummary(req.userId!, from, to));
});

transactionsRouter.get("/summary/year", async (req: AuthRequest, res) => {
  const year = (req.query.year as string) || "";
  if (!/^\d{4}$/.test(year)) return res.status(400).json({ error: "invalid_year" });
  return res.json(await getSummary(req.userId!, `${year}-01-01`, `${year}-12-31`));
});

async function getSummary(userId: string, from: string, to: string) {
  const totals = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN type='in' THEN amount_minor ELSE 0 END),0) as income_minor,
       COALESCE(SUM(CASE WHEN type='out' THEN amount_minor ELSE 0 END),0) as expense_minor
     FROM transactions WHERE user_id=$1 AND date >= $2 AND date <= $3`,
    [userId, from, to]
  );
  const incomeMinor = Number((totals.rows[0] as any).income_minor);
  const expenseMinor = Number((totals.rows[0] as any).expense_minor);

  const byCategory = await pool.query(
    `SELECT c.id as category_id, c.name as category_name, c.color as category_color, t.type,
            COALESCE(SUM(t.amount_minor),0) as total_minor
     FROM transactions t JOIN categories c ON c.id=t.category_id
     WHERE t.user_id=$1 AND t.date >= $2 AND t.date <= $3
     GROUP BY c.id, c.name, c.color, t.type
     ORDER BY total_minor DESC`,
    [userId, from, to]
  );

  const byDay = await pool.query(
    `SELECT date as date,
            COALESCE(SUM(CASE WHEN type='in' THEN amount_minor ELSE 0 END),0) as income_minor,
            COALESCE(SUM(CASE WHEN type='out' THEN amount_minor ELSE 0 END),0) as expense_minor
     FROM transactions WHERE user_id=$1 AND date >= $2 AND date <= $3
     GROUP BY date ORDER BY date ASC`,
    [userId, from, to]
  );

  return {
    from, to,
    incomeMinor,
    expenseMinor,
    balanceMinor: incomeMinor - expenseMinor,
    byCategory: byCategory.rows.map((r: any) => ({ ...r, total_minor: Number(r.total_minor) })),
    byDay: byDay.rows.map((r: any) => ({
      date: normalizeDate(r.date),
      incomeMinor: Number(r.income_minor),
      expenseMinor: Number(r.expense_minor),
      balanceMinor: Number(r.income_minor) - Number(r.expense_minor),
    })),
  };
}
