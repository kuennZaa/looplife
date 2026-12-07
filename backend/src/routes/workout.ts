import { Router } from "express";
import { z } from "zod";
import { pool, withTx } from "../lib/db.js";
import { AuthRequest, requireAuth } from "../middleware/auth.js";
import { isValidDateStr, normalizeDate } from "../lib/money.js";

export const workoutRouter = Router();
workoutRouter.use(requireAuth);

const PRESETS = ["Push","Pull","Legs","Upper","Lower","Front","Back","Chest","Shoulders","Arms","Core","Full Body","Cardio","Rest"];
const weekdaySchema = z.number().int().min(0).max(6);
const labelSchema = z.string().trim().min(1).max(60);

function normalizeLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ");
}

const dayInputSchema = z.object({
  weekday: weekdaySchema,
  label: labelSchema,
  isRest: z.boolean(),
});

const programSchema = z.object({
  name: z.string().trim().min(1).max(60),
  days: z.array(dayInputSchema).length(7),
});

function validateDays(days: { weekday: number; label: string; isRest: boolean }[]) {
  const seen = new Set<number>();
  for (const d of days) {
    if (seen.has(d.weekday)) return "duplicate_weekday";
    seen.add(d.weekday);
  }
  for (let i = 0; i < 7; i++) if (!seen.has(i)) return "missing_weekday";
  return null;
}

workoutRouter.get("/presets", async (_req: AuthRequest, res) => {
  res.json({ presets: PRESETS });
});

workoutRouter.get("/programs", async (req: AuthRequest, res) => {
  const programs = await pool.query(
    "SELECT id, name, is_active, created_at FROM programs WHERE user_id=$1 ORDER BY created_at ASC",
    [req.userId]
  );
  const ids = programs.rows.map((p: any) => p.id);
  let days: any[] = [];
  if (ids.length > 0) {
    const d = await pool.query(
      "SELECT id, program_id, weekday, label, is_rest FROM program_days WHERE user_id=$1 ORDER BY weekday ASC",
      [req.userId]
    );
    days = d.rows;
  }
  const byProgram = new Map<string, any[]>();
  for (const d of days) {
    const arr = byProgram.get(d.program_id) || [];
    arr.push({ weekday: d.weekday, label: d.label, isRest: d.is_rest });
    byProgram.set(d.program_id, arr);
  }
  res.json({
    programs: programs.rows.map((p: any) => ({
      id: p.id, name: p.name, isActive: p.is_active, createdAt: p.created_at,
      days: byProgram.get(p.id) || [],
    })),
  });
});

workoutRouter.post("/programs", async (req: AuthRequest, res) => {
  const parsed = programSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const err = validateDays(parsed.data.days);
  if (err) return res.status(400).json({ error: err });
  const name = normalizeLabel(parsed.data.name);

  const program = await withTx(async (client) => {
    const count = await client.query("SELECT COUNT(*)::int as n FROM programs WHERE user_id=$1", [req.userId]);
    const isFirst = ((count.rows[0] as any).n ?? 0) === 0;
    const p = await client.query(
      "INSERT INTO programs (user_id, name, is_active) VALUES ($1,$2,$3) RETURNING id, name, is_active, created_at",
      [req.userId, name, isFirst]
    );
    const prog = p.rows[0] as any;
    for (const day of parsed.data.days) {
      const label = normalizeLabel(day.label);
      const isRest = !!day.isRest || label.toLowerCase() === "rest";
      await client.query(
        "INSERT INTO program_days (program_id, user_id, weekday, label, is_rest) VALUES ($1,$2,$3,$4,$5)",
        [prog.id, req.userId, day.weekday, isRest ? (label || "Rest") : label, isRest]
      );
    }
    return prog;
  });

  return res.status(201).json({ program: { id: program.id, name: program.name, isActive: program.is_active, days: parsed.data.days } });
});

workoutRouter.put("/programs/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const parsed = programSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const existing = await pool.query("SELECT id FROM programs WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });

  await withTx(async (client) => {
    if (parsed.data.name) {
      await client.query("UPDATE programs SET name=$1 WHERE id=$2 AND user_id=$3", [normalizeLabel(parsed.data.name), id, req.userId]);
    }
    if (parsed.data.days) {
      const err = validateDays(parsed.data.days);
      if (err) throw Object.assign(new Error(err), { status: 400, code: err });
      await client.query("DELETE FROM program_days WHERE program_id=$1 AND user_id=$2", [id, req.userId]);
      for (const day of parsed.data.days) {
        const label = normalizeLabel(day.label);
        const isRest = !!day.isRest || label.toLowerCase() === "rest";
        await client.query(
          "INSERT INTO program_days (program_id, user_id, weekday, label, is_rest) VALUES ($1,$2,$3,$4,$5)",
          [id, req.userId, day.weekday, isRest ? (label || "Rest") : label, isRest]
        );
      }
    }
  });

  const prog = await pool.query("SELECT id, name, is_active FROM programs WHERE id=$1 AND user_id=$2", [id, req.userId]);
  const days = await pool.query("SELECT weekday, label, is_rest FROM program_days WHERE program_id=$1 AND user_id=$2 ORDER BY weekday ASC", [id, req.userId]);
  return res.json({
    program: {
      ...(prog.rows[0] as any),
      isActive: (prog.rows[0] as any).is_active,
      days: days.rows.map((d: any) => ({ weekday: d.weekday, label: d.label, isRest: d.is_rest })),
    },
  });
});

workoutRouter.post("/programs/:id/activate", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const existing = await pool.query("SELECT id FROM programs WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });
  await withTx(async (client) => {
    await client.query("UPDATE programs SET is_active=false WHERE user_id=$1", [req.userId]);
    await client.query("UPDATE programs SET is_active=true WHERE id=$1 AND user_id=$2", [id, req.userId]);
  });
  return res.json({ ok: true });
});

workoutRouter.delete("/programs/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const existing = await pool.query("SELECT id, is_active FROM programs WHERE id=$1 AND user_id=$2", [id, req.userId]);
  if (existing.rows.length === 0) return res.status(404).json({ error: "not_found" });
  const wasActive = (existing.rows[0] as any).is_active;
  await withTx(async (client) => {
    await client.query("DELETE FROM programs WHERE id=$1 AND user_id=$2", [id, req.userId]);
    if (wasActive) {
      const next = await client.query("SELECT id FROM programs WHERE user_id=$1 ORDER BY created_at ASC LIMIT 1", [req.userId]);
      if (next.rows.length > 0) await client.query("UPDATE programs SET is_active=true WHERE id=$1", [(next.rows[0] as any).id]);
    }
  });
  return res.json({ ok: true });
});

workoutRouter.get("/today", async (req: AuthRequest, res) => {
  const date = (req.query.date as string) || "";
  if (!isValidDateStr(date)) return res.status(400).json({ error: "invalid_date" });
  const info = await getDayInfo(req.userId!, date);
  return res.json(info);
});

workoutRouter.get("/calendar", async (req: AuthRequest, res) => {
  const month = (req.query.month as string) || "";
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: "invalid_month" });
  const year = parseInt(month.slice(0,4),10);
  const mon = parseInt(month.slice(5,7),10);
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const from = `${month}-01`;
  const to = `${month}-${String(lastDay).padStart(2,"0")}`;

  const active = await getActiveProgram(req.userId!);
  const checks = await pool.query(
    "SELECT date as date, checked, marked_rest FROM workout_checks WHERE user_id=$1 AND date >= $2 AND date <= $3",
    [req.userId, from, to]
  );
  const checkMap = new Map<string, { checked: boolean; marked_rest: boolean }>();
  for (const row of checks.rows as any[]) checkMap.set(normalizeDate(row.date), { checked: !!row.checked, marked_rest: !!row.marked_rest });

  const days = [];
  for (let d = 1; d <= lastDay; d++) {
    const date = `${month}-${String(d).padStart(2,"0")}`;
    days.push(resolveDay(date, active, checkMap.get(date), (req.query.today as string) || null));
  }
  return res.json({ month, days, program: active ? { id: active.id, name: active.name } : null });
});

workoutRouter.post("/check", async (req: AuthRequest, res) => {
  const parsed = z.object({
    date: z.string().refine(isValidDateStr, "invalid_date"),
    checked: z.boolean().optional(),
    markedRest: z.boolean().optional(),
    toggle: z.boolean().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });
  const { date, markedRest } = parsed.data;
  const active = await getActiveProgram(req.userId!);

  const existing = await pool.query("SELECT checked, marked_rest FROM workout_checks WHERE user_id=$1 AND date=$2", [req.userId, date]);
  let checked = parsed.data.checked;
  if (parsed.data.toggle) {
    const cur = existing.rows.length > 0 ? !!(existing.rows[0] as any).checked : false;
    checked = !cur;
  }
  if (checked === undefined && markedRest === undefined) return res.status(400).json({ error: "no_changes" });

  const curChecked = existing.rows.length > 0 ? !!(existing.rows[0] as any).checked : false;
  const curRest = existing.rows.length > 0 ? !!(existing.rows[0] as any).marked_rest : false;
  const nextChecked = checked !== undefined ? checked : curChecked;
  const nextRest = markedRest !== undefined ? markedRest : curRest;
  const finalChecked = nextRest ? false : nextChecked;

  await pool.query(
    `INSERT INTO workout_checks (user_id, date, checked, marked_rest, program_id, updated_at)
     VALUES ($1,$2,$3,$4,$5,now())
     ON CONFLICT (user_id, date) DO UPDATE SET checked=$3, marked_rest=$4, program_id=$5, updated_at=now()`,
    [req.userId, date, finalChecked, nextRest, active?.id || null]
  );

  return res.json({ ok: true, date, checked: finalChecked, markedRest: nextRest });
});

type ActiveProgram = { id: string; name: string; days: { weekday: number; label: string; is_rest: boolean }[] } | null;

async function getActiveProgram(userId: string): Promise<ActiveProgram> {
  const p = await pool.query("SELECT id, name FROM programs WHERE user_id=$1 AND is_active=true LIMIT 1", [userId]);
  if (p.rows.length === 0) return null;
  const prog = p.rows[0] as any;
  const days = await pool.query("SELECT weekday, label, is_rest FROM program_days WHERE program_id=$1 AND user_id=$2 ORDER BY weekday ASC", [prog.id, userId]);
  return { id: prog.id, name: prog.name, days: days.rows as any[] };
}

function weekdayFromDateStr(date: string): number {
  const d = new Date(date + "T00:00:00Z");
  const js = d.getUTCDay(); // 0=Sun
  return (js + 6) % 7;
}

function resolveDay(date: string, program: ActiveProgram, check: { checked: boolean; marked_rest: boolean } | undefined, todayStr: string | null) {
  const weekday = weekdayFromDateStr(date);
  const progDay = program?.days.find((d) => d.weekday === weekday);
  const scheduledLabel = progDay?.label || "Rest";
  const scheduledRest = progDay ? !!progDay.is_rest : true;
  const checked = !!check?.checked;
  const markedRest = !!check?.marked_rest;
  const isRest = scheduledRest || markedRest;
  const isPast = todayStr ? date < todayStr : false;
  const isToday = todayStr ? date === todayStr : false;
  const missed = isPast && !isRest && !checked;
  let status: "checked" | "missed" | "rest" | "open" | "future" = "open";
  if (isRest) status = "rest";
  else if (checked) status = "checked";
  else if (missed) status = "missed";
  else if (todayStr && date > todayStr) status = "future";
  else status = "open";
  return { date, weekday, label: scheduledLabel, scheduledRest, checked, markedRest, isRest, missed, status, isToday, isPast };
}

async function getDayInfo(userId: string, date: string) {
  const active = await getActiveProgram(userId);
  const check = await pool.query("SELECT checked, marked_rest FROM workout_checks WHERE user_id=$1 AND date=$2", [userId, date]);
  const c = check.rows.length > 0 ? { checked: !!(check.rows[0] as any).checked, marked_rest: !!(check.rows[0] as any).marked_rest } : undefined;
  const day = resolveDay(date, active, c, date);
  return { ...day, program: active ? { id: active.id, name: active.name } : null };
}
