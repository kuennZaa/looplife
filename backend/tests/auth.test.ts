import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { resetDb } from "./reset.js";

const app = createApp();

describe("auth", () => {
  beforeEach(async () => { await resetDb(); });

  it("registers, returns recovery key, and logs in", async () => {
    const reg = await request(app).post("/api/auth/register").send({ username: "alice", password: "password123" });
    expect(reg.status).toBe(201);
    expect(reg.body.user.username).toBe("alice");
    expect(typeof reg.body.recoveryKey).toBe("string");
    expect(reg.body.recoveryKey.length).toBeGreaterThan(10);
    expect(reg.body.accessToken).toBeTruthy();
    expect(reg.body.refreshToken).toBeTruthy();

    const login = await request(app).post("/api/auth/login").send({ username: "alice", password: "password123", stayLoggedIn: true });
    expect(login.status).toBe(200);
    expect(login.body.accessToken).toBeTruthy();
  });

  it("rejects wrong password with generic message", async () => {
    await request(app).post("/api/auth/register").send({ username: "bob", password: "password123" });
    const login = await request(app).post("/api/auth/login").send({ username: "bob", password: "wrongpass" });
    expect(login.status).toBe(401);
    expect(login.body.error).toBe("invalid_credentials");
  });

  it("rejects unknown user with same generic message", async () => {
    const login = await request(app).post("/api/auth/login").send({ username: "nobody", password: "wrongpass" });
    expect(login.status).toBe(401);
    expect(login.body.error).toBe("invalid_credentials");
  });

  it("resets password with recovery key and rotates it", async () => {
    const reg = await request(app).post("/api/auth/register").send({ username: "carol", password: "password123" });
    const key = reg.body.recoveryKey;
    const reset = await request(app).post("/api/auth/recover/reset").send({ username: "carol", recoveryKey: key, newPassword: "newpassword123" });
    expect(reset.status).toBe(200);
    expect(reset.body.ok).toBe(true);
    expect(reset.body.recoveryKey).toBeTruthy();
    expect(reset.body.recoveryKey).not.toBe(key);

    const oldLogin = await request(app).post("/api/auth/login").send({ username: "carol", password: "password123" });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post("/api/auth/login").send({ username: "carol", password: "newpassword123" });
    expect(newLogin.status).toBe(200);

    // old recovery key should not work
    const reset2 = await request(app).post("/api/auth/recover/reset").send({ username: "carol", recoveryKey: key, newPassword: "anotherpass123" });
    expect(reset2.status).toBe(400);
  });

  it("refreshes token and revokes old refresh", async () => {
    const reg = await request(app).post("/api/auth/register").send({ username: "dave", password: "password123" });
    const refresh1 = reg.body.refreshToken;
    const r = await request(app).post("/api/auth/refresh").send({ refreshToken: refresh1 });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.refreshToken).toBeTruthy();
    // reuse old token should fail
    const r2 = await request(app).post("/api/auth/refresh").send({ refreshToken: refresh1 });
    expect(r2.status).toBe(401);
  });
});
