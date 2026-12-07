export const config = {
  port: parseInt(process.env.PORT || "3001", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || "",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "",
  accessTtlMinutes: parseInt(process.env.ACCESS_TOKEN_TTL_MINUTES || "15", 10),
  refreshTtlDays: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS || "30", 10),
  refreshTtlDaysShort: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS_SHORT || "1", 10),
  corsOrigin: (process.env.CORS_ORIGIN || "").split(",").map((s: string) => s.trim()).filter(Boolean),
};

export function assertConfig() {
  const missing: string[] = [];
  if (!process.env.DATABASE_URL) missing.push("DATABASE_URL");
  if (!config.jwtAccessSecret || config.jwtAccessSecret.length < 24) missing.push("JWT_ACCESS_SECRET (>=24 chars)");
  if (!config.jwtRefreshSecret || config.jwtRefreshSecret.length < 24) missing.push("JWT_REFRESH_SECRET (>=24 chars)");
  if (missing.length) {
    throw new Error("Missing/weak config: " + missing.join(", "));
  }
}
