import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { resetDb } from "./reset.js";

const app = createApp();

async function register(username: string) {
  const res = await request(app).post("/api/auth/register").send({ username, password: "password123" });
  return { token: res.body.accessToken as string, user: res.body.user };
}

describe("data isolation", () => {
  beforeEach(async () => { await resetDb(); });

  it("user B cannot read or modify user A transactions", async () => {
    const a = await register("alice");
    const b = await register("bobby");

    const catsA = await request(app).get("/api/categories").set("Authorization", `Bearer ${a.token}`);
    const catId = catsA.body.categories[0].id;

    const tx = await request(app).post("/api/transactions").set("Authorization", `Bearer ${a.token}`)
      .send({ type: "out", amount: "100.50", categoryId: catId, date: "2026-12-07", note: "lunch" });
    expect(tx.status).toBe(201);
    const txId = tx.body.transaction.id;

    // B cannot list A's tx
    const listB = await request(app).get("/api/transactions").set("Authorization", `Bearer ${b.token}`);
    expect(listB.body.transactions).toHaveLength(0);

    // B cannot update A's tx
    const upd = await request(app).put(`/api/transactions/${txId}`).set("Authorization", `Bearer ${b.token}`).send({ note: "stolen" });
    expect(upd.status).toBe(404);

    // B cannot delete A's tx
    const del = await request(app).delete(`/api/transactions/${txId}`).set("Authorization", `Bearer ${b.token}`);
    expect(del.status).toBe(404);

    // A still sees it
    const listA = await request(app).get("/api/transactions").set("Authorization", `Bearer ${a.token}`);
    expect(listA.body.transactions).toHaveLength(1);
    expect(listA.body.transactions[0].note).toBe("lunch");
  });

  it("user B cannot access user A categories", async () => {
    const a = await register("alice2");
    const b = await register("bobby2");
    const catsA = await request(app).get("/api/categories").set("Authorization", `Bearer ${a.token}`);
    const catId = catsA.body.categories.find((c: any) => c.name === "Food").id;

    const upd = await request(app).put(`/api/categories/${catId}`).set("Authorization", `Bearer ${b.token}`).send({ name: "Hacked" });
    expect(upd.status).toBe(404);

    // A's category unchanged
    const catsA2 = await request(app).get("/api/categories").set("Authorization", `Bearer ${a.token}`);
    expect(catsA2.body.categories.find((c: any) => c.id === catId).name).toBe("Food");
  });

  it("user B cannot access user A workout programs", async () => {
    const a = await register("alice3");
    const b = await register("bobby3");
    const prog = await request(app).post("/api/workout/programs").set("Authorization", `Bearer ${a.token}`).send({
      name: "PPL",
      days: [
        { weekday: 0, label: "Push", isRest: false },
        { weekday: 1, label: "Pull", isRest: false },
        { weekday: 2, label: "Legs", isRest: false },
        { weekday: 3, label: "Push", isRest: false },
        { weekday: 4, label: "Pull", isRest: false },
        { weekday: 5, label: "Legs", isRest: false },
        { weekday: 6, label: "Rest", isRest: true },
      ],
    });
    expect(prog.status).toBe(201);
    const progId = prog.body.program.id;

    const listB = await request(app).get("/api/workout/programs").set("Authorization", `Bearer ${b.token}`);
    expect(listB.body.programs).toHaveLength(0);

    const del = await request(app).delete(`/api/workout/programs/${progId}`).set("Authorization", `Bearer ${b.token}`);
    expect(del.status).toBe(404);

    const listA = await request(app).get("/api/workout/programs").set("Authorization", `Bearer ${a.token}`);
    expect(listA.body.programs).toHaveLength(1);
  });
});
