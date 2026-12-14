import request from "supertest";
import { describe, expect, it } from "vitest";
import { app, createUserWithBalance, loginAs } from "../fixtures/appHelper.js";

describe("Auth dan hak akses (T-08, T-09, T-17)", () => {
  it("T-08: USER memanggil endpoint admin ditolak 403 FORBIDDEN", async () => {
    await createUserWithBalance("andi", 0);
    const token = await loginAs("andi");

    const res = await request(app)
      .get("/api/admin/transactions")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN");
  });

  it("T-09: memanggil /api/me/wallet tanpa token ditolak 401 UNAUTHENTICATED", async () => {
    const res = await request(app).get("/api/me/wallet");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
  });

  it("T-17: login dengan password salah ditolak 401 INVALID_CREDENTIALS", async () => {
    await createUserWithBalance("andi", 0);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "andi", password: "PasswordSalah1!" });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_CREDENTIALS");
    expect(res.body.accessToken).toBeUndefined();
  });
});
