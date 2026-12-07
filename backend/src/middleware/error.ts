import { Request, Response, NextFunction } from "express";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  console.error("[error]", err instanceof Error ? err.message : err);
  if (res.headersSent) return;
  return res.status(500).json({ error: "internal_error" });
}
