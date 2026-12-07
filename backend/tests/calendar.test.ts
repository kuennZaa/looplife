import { describe, it, expect } from "vitest";

// Mirror the server-side resolve logic for calendar status
function weekdayFromDateStr(date: string): number {
  const d = new Date(date + "T00:00:00Z");
  const js = d.getUTCDay();
  return (js + 6) % 7;
}

type ProgDay = { weekday: number; label: string; is_rest: boolean };
function resolveDay(date: string, days: ProgDay[], check: { checked: boolean; marked_rest: boolean } | undefined, todayStr: string) {
  const weekday = weekdayFromDateStr(date);
  const progDay = days.find((d) => d.weekday === weekday);
  const scheduledRest = progDay ? !!progDay.is_rest : true;
  const checked = !!check?.checked;
  const markedRest = !!check?.marked_rest;
  const isRest = scheduledRest || markedRest;
  const isPast = date < todayStr;
  const missed = isPast && !isRest && !checked;
  let status: string = "open";
  if (isRest) status = "rest";
  else if (checked) status = "checked";
  else if (missed) status = "missed";
  else if (date > todayStr) status = "future";
  return { status, missed, isRest, weekday };
}

const pplxul: ProgDay[] = [
  { weekday: 0, label: "Push", is_rest: false },
  { weekday: 1, label: "Pull", is_rest: false },
  { weekday: 2, label: "Legs", is_rest: false },
  { weekday: 3, label: "Upper", is_rest: false },
  { weekday: 4, label: "Lower", is_rest: false },
  { weekday: 5, label: "Full Body", is_rest: false },
  { weekday: 6, label: "Rest", is_rest: true },
];

describe("calendar logic", () => {
  it("computes Monday as weekday 0", () => {
    expect(weekdayFromDateStr("2026-12-07")).toBe(0); // Monday
    expect(weekdayFromDateStr("2026-12-06")).toBe(6); // Sunday
  });

  it("marks past unchecked non-rest as missed (gray)", () => {
    // 2026-12-07 is a Monday (Push) - if today is 2026-12-08 and not checked => missed
    const r = resolveDay("2026-12-07", pplxul, undefined, "2026-12-08");
    expect(r.status).toBe("missed");
    expect(r.missed).toBe(true);
  });

  it("marks checked past day as checked (green)", () => {
    const r = resolveDay("2026-12-07", pplxul, { checked: true, marked_rest: false }, "2026-12-08");
    expect(r.status).toBe("checked");
    expect(r.missed).toBe(false);
  });

  it("marks rest day as rest (white) even if past and unchecked", () => {
    // 2026-12-06 is Sunday, scheduled rest
    const r = resolveDay("2026-12-06", pplxul, undefined, "2026-12-08");
    expect(r.status).toBe("rest");
    expect(r.missed).toBe(false);
  });

  it("manual rest override makes a scheduled day rest (white), not missed", () => {
    const r = resolveDay("2026-12-07", pplxul, { checked: false, marked_rest: true }, "2026-12-08");
    expect(r.status).toBe("rest");
    expect(r.missed).toBe(false);
  });

  it("today scheduled non-rest unchecked is open (not missed)", () => {
    const r = resolveDay("2026-12-07", pplxul, undefined, "2026-12-07");
    expect(r.status).toBe("open");
    expect(r.missed).toBe(false);
  });

  it("future day is future", () => {
    const r = resolveDay("2026-12-09", pplxul, undefined, "2026-12-07");
    expect(r.status).toBe("future");
  });

  it("checked day stays checked even if scheduled rest? (checked wins visually) - but rest override forces unchecked", () => {
    // marked rest forces unchecked by API; status becomes rest
    const r = resolveDay("2026-12-08", pplxul, { checked: false, marked_rest: true }, "2026-12-09");
    expect(r.status).toBe("rest");
  });
});
