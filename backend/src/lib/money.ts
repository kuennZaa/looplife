export const DEFAULT_CATEGORIES: { name: string; color: string }[] = [
  { name: "Food", color: "#7A8F7A" },
  { name: "Transport", color: "#6E7F8D" },
  { name: "Salary", color: "#8A8A7A" },
  { name: "Shopping", color: "#8D7E8A" },
  { name: "Bills", color: "#7A848D" },
  { name: "Health", color: "#8D8A7A" },
  { name: "Other", color: "#808080" },
];

export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === s;
}

export function todayStr(): string {
  // UTC date string; client sends its local date for entries, which we store as-is.
  return new Date().toISOString().slice(0, 10);
}

export function parseMinorAmount(input: unknown): number | null {
  // Accept integer satang (number) or a decimal string/number of THB with up to 2 decimals.
  if (typeof input === "number") {
    if (!Number.isFinite(input) || !Number.isInteger(input) || input < 0) return null;
    return input;
  }
  if (typeof input === "string") {
    const s = input.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const [whole, frac = ""] = s.split(".");
    const minor = parseInt(whole, 10) * 100 + parseInt((frac + "00").slice(0, 2), 10);
    if (!Number.isSafeInteger(minor) || minor < 0) return null;
    return minor;
  }
  return null;
}

export function formatTHB(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = (abs % 100).toString().padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}
export function normalizeDate(val: unknown): string {
  if (typeof val === "string") return val.slice(0, 10);
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}
