import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { resetDb } from "./reset.js";

const app = createApp();

async function register(username: string) {
  const res = await request(app).post("/api/auth/register").send({ username, password: "password123" });
  return { token: res.body.accessToken as string };
}

describe("transactions & summaries", () => {
  beforeEach(async () => { await resetDb(); });

  it("creates transactions and computes correct satang summaries", async () => {
    const { token } = await register("money1");
    const cats = await request(app).get("/api/categories").set("Authorization", `Bearer ${token}`);
    const food = cats.body.categories.find((c: any) => c.name === "Food").id;
    const salary = cats.body.categories.find((c: any) => c.name === "Salary").id;

    // 100.50 THB out, 2500.00 THB in, 0.01 THB out
    const t1 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "out", amount: "100.50", categoryId: food, date: "2026-12-01", note: "lunch" });
    expect(t1.status).toBe(201);
    expect(t1.body.transaction.amount_minor).toBe(10050);

    const t2 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "in", amount: "2500.00", categoryId: salary, date: "2026-12-01", note: "pay" });
    expect(t2.status).toBe(201);
    expect(t2.body.transaction.amount_minor).toBe(250000);

    const t3 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "out", amount: "0.01", categoryId: food, date: "2026-12-02", note: "fee" });
    expect(t3.status).toBe(201);

    const month = await request(app).get("/api/transactions/summary/month?month=2026-12").set("Authorization", `Bearer ${token}`);
    expect(month.status).toBe(200);
    expect(month.body.incomeMinor).toBe(250000);
    expect(month.body.expenseMinor).toBe(10051); // 10050 + 1
    expect(month.body.balanceMinor).toBe(239949);

    const day = await request(app).get("/api/transactions/summary/day?date=2026-12-01").set("Authorization", `Bearer ${token}`);
    expect(day.body.incomeMinor).toBe(250000);
    expect(day.body.expenseMinor).toBe(10050);
    expect(day.body.balanceMinor).toBe(239950);

    const year = await request(app).get("/api/transactions/summary/year?year=2026").set("Authorization", `Bearer ${token}`);
    expect(year.body.incomeMinor).toBe(250000);
    expect(year.body.expenseMinor).toBe(10051);
  });

  it("rejects invalid amounts and negative values", async () => {
    const { token } = await register("money2");
    const cats = await request(app).get("/api/categories").set("Authorization", `Bearer ${token}`);
    const food = cats.body.categories.find((c: any) => c.name === "Food").id;

    const bad1 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "out", amount: "-1.00", categoryId: food, date: "2026-12-01" });
    expect(bad1.status).toBe(400);

    const bad2 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "out", amount: "1.234", categoryId: food, date: "2026-12-01" });
    expect(bad2.status).toBe(400);

    const bad3 = await request(app).post("/api/transactions").set("Authorization", `Bearer ${token}`)
      .send({ type: "out", amount: "0", categoryId: food, date: "2026-12-01" });
    expect(bad3.status).toBe(400);
  });
});
