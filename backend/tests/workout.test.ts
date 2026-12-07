import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { resetDb } from "./reset.js";

const app = createApp();

async function register(username: string) {
  const res = await request(app).post("/api/auth/register").send({ username, password: "password123" });
  return { token: res.body.accessToken as string };
}

describe("workout", () => {
  beforeEach(async () => { await resetDb(); });

  it("creates program, checks day, and computes calendar statuses", async () => {
    const { token } = await register("fit1");
    const prog = await request(app).post("/api/workout/programs").set("Authorization", `Bearer ${token}`).send({
      name: "PPL",
      days: [
        { weekday: 0, label: "Push", isRest: false },
        { weekday: 1, label: "Pull", isRest: false },
        { weekday: 2, label: "Legs", isRest: false },
        { weekday: 3, label: "Upper", isRest: false },
        { weekday: 4, label: "Lower", isRest: false },
        { weekday: 5, label: "Full Body", isRest: false },
        { weekday: 6, label: "Rest", isRest: true },
      ],
    });
    expect(prog.status).toBe(201);
    expect(prog.body.program.isActive).toBe(true);

    // Mark 2026-12-07 (Mon, Push) as checked
    const check = await request(app).post("/api/workout/check").set("Authorization", `Bearer ${token}`)
      .send({ date: "2026-12-07", checked: true });
    expect(check.status).toBe(200);
    expect(check.body.checked).toBe(true);

    // Calendar for Dec 2026, today=2026-12-08
    const cal = await request(app).get("/api/workout/calendar?month=2026-12&today=2026-12-08").set("Authorization", `Bearer ${token}`);
    expect(cal.status).toBe(200);
    const days = cal.body.days;
    const d7 = days.find((d: any) => d.date === "2026-12-07"); // Mon checked
    const d6 = days.find((d: any) => d.date === "2026-12-06"); // Sun scheduled rest
    const d1 = days.find((d: any) => d.date === "2026-12-01"); // Tue past unchecked
    expect(d7.status).toBe("checked");
    expect(d6.status).toBe("rest");
    expect(d1.status).toBe("missed");

    // Manual rest override makes a past scheduled day not missed
    await request(app).post("/api/workout/check").set("Authorization", `Bearer ${token}`)
      .send({ date: "2026-12-01", markedRest: true });
    const cal2 = await request(app).get("/api/workout/calendar?month=2026-12&today=2026-12-08").set("Authorization", `Bearer ${token}`);
    const d1b = cal2.body.days.find((d: any) => d.date === "2026-12-01");
    expect(d1b.status).toBe("rest");
    expect(d1b.missed).toBe(false);
  });
});
