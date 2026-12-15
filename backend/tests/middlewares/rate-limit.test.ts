import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import {
  createUserWithBalance,
  ensureAdmin,
  getWalletBalance,
  loginAs,
} from "../fixtures/appHelper.js";

function createLimitedApp() {
  return createApp({
    rateLimit: {
      enabled: true,
      windowMs: 60_000,
      loginMax: 3,
      transferMax: 2,
      topupMax: 2,
    },
  });
}

describe("Rate limiting (BON-01)", () => {
  it("membatasi percobaan login dan mengembalikan 429 RATE_LIMITED", async () => {
    const app = createLimitedApp();
    await createUserWithBalance("andi", 0);

    for (let i = 0; i < 3; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.10")
        .send({ username: "andi", password: "PasswordSalah1!" });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.10")
      .send({ username: "andi", password: "PasswordSalah1!" });

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toContain("application/problem+json");
    expect(blocked.headers["ratelimit-limit"]).toBe("3");
    expect(blocked.headers["retry-after"]).toBeDefined();
    expect(blocked.body.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMITED");

    // IP berbeda tidak ikut terblokir.
    const otherIp = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.11")
      .send({ username: "andi", password: "User123!" });
    expect(otherIp.status).toBe(200);
  });

  it("membatasi transfer per user tanpa memblokir user lain di IP yang sama", async () => {
    const app = createLimitedApp();
    const andi = await createUserWithBalance("andi", 100_000);
    await createUserWithBalance("budi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const [tokenAndi, tokenBudi] = await Promise.all([loginAs("andi"), loginAs("budi")]);

    for (let i = 0; i < 2; i++) {
      const ok = await request(app)
        .post("/api/me/transfers")
        .set("Authorization", `Bearer ${tokenAndi}`)
        .set("Idempotency-Key", randomUUID())
        .set("X-Forwarded-For", "203.0.113.10")
        .send({ recipientUserId: kantin.id, amount: 10_000 });
      expect(ok.status).toBe(201);
    }

    const blocked = await request(app)
      .post("/api/me/transfers")
      .set("Authorization", `Bearer ${tokenAndi}`)
      .set("Idempotency-Key", randomUUID())
      .set("X-Forwarded-For", "203.0.113.10")
      .send({ recipientUserId: kantin.id, amount: 10_000 });

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toContain("application/problem+json");
    expect(blocked.body.code).toBe("RATE_LIMITED");
    expect(await getWalletBalance(andi.id)).toBe(80_000);

    // User berbeda di belakang IP proxy yang sama tetap diizinkan.
    const budiTransfer = await request(app)
      .post("/api/me/transfers")
      .set("Authorization", `Bearer ${tokenBudi}`)
      .set("Idempotency-Key", randomUUID())
      .set("X-Forwarded-For", "203.0.113.10")
      .send({ recipientUserId: kantin.id, amount: 10_000 });
    expect(budiTransfer.status).toBe(201);
  });

  it("membatasi top up admin dan mengembalikan 429 RATE_LIMITED", async () => {
    const app = createLimitedApp();
    await ensureAdmin();
    const andi = await createUserWithBalance("andi", 0);
    const tokenAdmin = await loginAs("admin");

    for (let i = 0; i < 2; i++) {
      const ok = await request(app)
        .post("/api/admin/topups")
        .set("Authorization", `Bearer ${tokenAdmin}`)
        .set("Idempotency-Key", randomUUID())
        .send({ userId: andi.id, amount: 50_000, note: "Top up test" });
      expect(ok.status).toBe(201);
    }

    const blocked = await request(app)
      .post("/api/admin/topups")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .set("Idempotency-Key", randomUUID())
      .send({ userId: andi.id, amount: 50_000, note: "Top up test" });

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toContain("application/problem+json");
    expect(blocked.body.code).toBe("RATE_LIMITED");
    expect(await getWalletBalance(andi.id)).toBe(100_000);
  });
});
