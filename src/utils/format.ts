export function formatTHB(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minor));
  const whole = Math.floor(abs / 100);
  const frac = (abs % 100).toString().padStart(2, "0");
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}฿${wholeStr}.${frac}`;
}

export function parseAmountToMinor(input: string): number | null {
  const s = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [w, f = ""] = s.split(".");
  const minor = parseInt(w, 10) * 100 + parseInt((f + "00").slice(0, 2), 10);
  if (!Number.isSafeInteger(minor) || minor < 0) return null;
  return minor;
}

export function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function monthStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatDateDisplay(date: string): string {
  // YYYY-MM-DD -> DD/MM/YYYY
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

export function weekdayMondayFirst(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00");
  const js = d.getDay(); // 0 Sun
  return (js + 6) % 7;
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
